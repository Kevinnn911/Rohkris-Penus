// File: server/utils/data/forms.ts

import type {
  EventFormRow,
  EventFormVersionRow,
  EventRow,
  FormResponseFileRow,
  FormResponseRow,
} from "#shared/types/db";
import type { FormDefinition, FormSettings, StoredAnswers } from "#shared/types/forms";
import { COLLECTIVE_DEFAULT_MAX_PARTICIPANTS } from "#shared/utils/forms/collective";
import { parseDefinition } from "#shared/utils/forms/definition-schema";
import {
  areAllSchoolsFull,
  isSchoolQuotaEnforced,
  parseSchoolQuotasConfig,
  resolveRegistrationType,
} from "#shared/utils/forms/school-quota";
import type { InternalFormSummary } from "#shared/utils/status";
import { normalizeTicketDesign } from "#shared/utils/tickets/designs";
import { query, queryOne, type TxConnection } from "~~/server/utils/db";
import { ensureExtendedFormTicketSchema } from "~~/server/utils/db/ensure-collective-schema";
import { getFormTokenSecret, isDatabaseConfigured } from "~~/server/utils/env";
import { EDIT_TOKEN_PATTERN, deriveFormSecret, hashEditToken, signFormToken } from "~~/server/utils/forms/token";
import { parseBenefitsConfig } from "~~/server/utils/tickets/ticket-code";

/**
 * Query formulir internal.
 *
 * Fungsi "admin" WAJIB dipanggil setelah requireAdmin()/requireAdminSession().
 * Fungsi publik hanya mengembalikan formulir milik kegiatan yang sudah
 * published (diperiksa pemanggil lewat getEventBySlug).
 */

/** Definisi dari kolom JSON. Definisi rusak dianggap tidak ada (dicatat di log). */
export function readDefinition(raw: string | null | undefined): FormDefinition | null {
  if (!raw) return null;
  try {
    const hasil = parseDefinition(JSON.parse(raw));
    if (hasil.ok) return hasil.definition;
    console.error("Definisi formulir tidak valid:", hasil.issues[0]?.message);
  } catch (error) {
    console.error("Definisi formulir rusak:", (error as Error).message);
  }
  return null;
}

/** Jawaban tersimpan (JSON). Nilai rusak -> objek kosong agar tampilan tidak crash. */
export function readAnswers(raw: string | null | undefined): StoredAnswers {
  if (!raw) return {};
  try {
    const v: unknown = JSON.parse(raw);
    return typeof v === "object" && v !== null && !Array.isArray(v) ? (v as StoredAnswers) : {};
  } catch {
    return {};
  }
}

export type PublicFormSettings = Pick<
  FormSettings,
  | "quota"
  | "collectEmail"
  | "allowEdit"
  | "consentText"
  | "ticketEnabled"
  | "ticketDesign"
  | "collectiveEnabled"
  | "registrationType"
  | "collectiveTicketMode"
  | "collectiveMaxParticipants"
  | "schoolQuotaEnabled"
>;

/**
 * Pengaturan formulir aman untuk halaman pendaftaran & ubah jawaban publik.
 * Sengaja menghilangkan tautan/pesan undangan WhatsApp, pesan konfirmasi privat,
 * opsi internal admin, dan pemetaan ID pertanyaan internal.
 */
export function toPublicFormSettings(
  row: Pick<
    EventFormRow,
    | "quota"
    | "collect_email"
    | "allow_edit"
    | "consent_text"
    | "ticket_enabled"
    | "collective_enabled"
    | "registration_type"
    | "collective_ticket_mode"
    | "collective_max_participants"
    | "school_quota_enabled"
  >,
  eventTicketDesign?: string | null,
): PublicFormSettings {
  const registrationType = resolveRegistrationType(row.registration_type, row.collective_enabled);
  return {
    quota: row.quota,
    collectEmail: Boolean(row.collect_email),
    allowEdit: Boolean(row.allow_edit),
    consentText: row.consent_text,
    ticketEnabled: row.ticket_enabled === undefined ? true : Boolean(row.ticket_enabled),
    ticketDesign: normalizeTicketDesign(eventTicketDesign),
    collectiveEnabled: registrationType !== "individual",
    registrationType,
    collectiveTicketMode: row.collective_ticket_mode ?? "group_single",
    collectiveMaxParticipants:
      row.collective_max_participants && row.collective_max_participants > 0
        ? row.collective_max_participants
        : COLLECTIVE_DEFAULT_MAX_PARTICIPANTS,
    schoolQuotaEnabled: Boolean(row.school_quota_enabled),
  };
}

export function settingsFromRow(
  row: EventFormRow,
  eventTicketDesign?: string | null,
): FormSettings {
  return {
    ...toPublicFormSettings(row, eventTicketDesign),
    limitOnePerEmail: Boolean(row.limit_one_per_email),
    sendConfirmation: Boolean(row.send_confirmation),
    confirmationMessage: row.confirmation_message,
    ticketNameQuestionId: row.ticket_name_question_id ?? null,
    ticketRedemptionMode: row.ticket_redemption_mode ?? "flexible",
    ticketBenefitsConfig: parseBenefitsConfig(row.ticket_benefits_config),
    whatsappEnabled: Boolean(row.whatsapp_enabled),
    whatsappUrl: row.whatsapp_url ?? null,
    whatsappMessage: row.whatsapp_message ?? null,
    collectiveRepPhoneQuestionId: row.collective_rep_phone_question_id ?? null,
    collectiveParticipantsQuestionId: row.collective_participants_question_id ?? null,
    schoolQuotasConfig: parseSchoolQuotasConfig(row.school_quotas_config),
  };
}

type SummarySourceRow = Pick<
  EventFormRow,
  | "question_count"
  | "quota"
  | "response_count"
  | "collective_enabled"
  | "registration_type"
  | "school_quota_enabled"
  | "school_quotas_config"
>;

export function summaryFromRow(
  row: SummarySourceRow,
  usedBySchoolId?: ReadonlyMap<string, number>,
): InternalFormSummary {
  const registrationType = resolveRegistrationType(row.registration_type, row.collective_enabled);
  const enforced = isSchoolQuotaEnforced(registrationType, row.school_quota_enabled);
  const schools = enforced ? parseSchoolQuotasConfig(row.school_quotas_config) : [];
  const schoolsFull =
    enforced && schools.length > 0 && usedBySchoolId
      ? areAllSchoolsFull(schools, usedBySchoolId, true)
      : false;
  return {
    questionCount: Number(row.question_count ?? 0),
    quota: row.quota,
    responseCount: Number(row.response_count ?? 0),
    collectiveEnabled: registrationType !== "individual",
    schoolsFull,
  };
}

/**
 * Menghitung total peserta terdaftar (`SUM(participant_count)`) per `school_id`
 * untuk satu formulir. Bisa berjalan di luar maupun di dalam transaksi terkunci.
 */
export async function getSchoolUsageCounts(
  formId: string,
  tx?: TxConnection,
): Promise<Map<string, number>> {
  const map = new Map<string, number>();
  if (!isDatabaseConfigured()) return map;
  try {
    const sql =
      "SELECT school_id, COALESCE(SUM(participant_count), 0) AS used FROM form_responses WHERE form_id = ? AND school_id IS NOT NULL GROUP BY school_id";
    const rows = tx
      ? await tx.query<{ school_id: string; used: number }>(sql, [formId])
      : await query<{ school_id: string; used: number }>(sql, [formId]);
    for (const row of rows) {
      if (row.school_id) {
        map.set(row.school_id, Math.max(0, Number(row.used ?? 0)));
      }
    }
  } catch (error) {
    console.error("Query penggunaan kuota sekolah gagal:", (error as Error).message);
  }
  return map;
}

export async function getFormByEventId(eventId: string): Promise<EventFormRow | null> {
  if (!isDatabaseConfigured()) return null;
  try {
    await ensureExtendedFormTicketSchema();
    return await queryOne<EventFormRow>("SELECT * FROM event_forms WHERE event_id = ?", [eventId]);
  } catch (error) {
    console.error("Query formulir gagal:", (error as Error).message);
    return null;
  }
}

/**
 * Menempelkan ringkasan formulir internal ke daftar kegiatan (satu query
 * tambahan, hanya untuk kegiatan bermode internal). Kegiatan eksternal tidak
 * disentuh, sehingga tampilan lama tetap bekerja bila tabel belum dimigrasi.
 */
export async function lampirkanFormulir<T extends Pick<EventRow, "id" | "registration_mode">>(
  events: T[],
): Promise<Array<T & { form: InternalFormSummary | null }>> {
  const internal = events.filter((e) => e.registration_mode === "internal").map((e) => e.id);
  const peta = new Map<string, InternalFormSummary>();
  if (internal.length > 0 && isDatabaseConfigured()) {
    const placeholders = internal.map(() => "?").join(", ");
    try {
      await ensureExtendedFormTicketSchema();
      const rows = await query<Pick<EventFormRow, "id" | "event_id"> & SummarySourceRow>(
        `SELECT id, event_id, question_count, quota, response_count, collective_enabled,
                registration_type, school_quota_enabled, school_quotas_config
           FROM event_forms
          WHERE event_id IN (${placeholders})`,
        internal,
      );

      const enforcedFormIds = rows
        .filter((row) => {
          const regType = resolveRegistrationType(row.registration_type, row.collective_enabled);
          return isSchoolQuotaEnforced(regType, row.school_quota_enabled);
        })
        .map((row) => row.id);

      const usageByForm = new Map<string, Map<string, number>>();
      if (enforcedFormIds.length > 0) {
        const formPlaceholders = enforcedFormIds.map(() => "?").join(", ");
        const usageRows = await query<{ form_id: string; school_id: string; used: number }>(
          `SELECT form_id, school_id, COALESCE(SUM(participant_count), 0) AS used
             FROM form_responses
            WHERE form_id IN (${formPlaceholders}) AND school_id IS NOT NULL
            GROUP BY form_id, school_id`,
          enforcedFormIds,
        );
        for (const u of usageRows) {
          let map = usageByForm.get(u.form_id);
          if (!map) {
            map = new Map<string, number>();
            usageByForm.set(u.form_id, map);
          }
          map.set(u.school_id, Math.max(0, Number(u.used ?? 0)));
        }
      }

      for (const row of rows) {
        peta.set(row.event_id, summaryFromRow(row, usageByForm.get(row.id) ?? new Map()));
      }
    } catch (error) {
      // Cadangan untuk database yang belum memiliki kolom collective_enabled.
      console.error("Query ringkasan formulir gagal:", (error as Error).message);
      try {
        const rows = await query<Pick<EventFormRow, "event_id" | "question_count" | "quota" | "response_count">>(
          `SELECT event_id, question_count, quota, response_count FROM event_forms
            WHERE event_id IN (${placeholders})`,
          internal,
        );
        for (const row of rows) peta.set(row.event_id, summaryFromRow(row));
      } catch (fallbackError) {
        console.error("Query ringkasan formulir cadangan gagal:", (fallbackError as Error).message);
      }
    }
  }
  return events.map((e) => ({ ...e, form: peta.get(e.id) ?? null }));
}

/** Satu kegiatan + ringkasan formulirnya. */
export async function lampirkanFormulirSatu<T extends Pick<EventRow, "id" | "registration_mode">>(
  event: T,
): Promise<T & { form: InternalFormSummary | null }> {
  const [hasil] = await lampirkanFormulir([event]);
  return hasil ?? { ...event, form: null };
}

// ---------------------------------------------------------------------------
// Admin
// ---------------------------------------------------------------------------

export async function getFormVersions(formId: string): Promise<Map<number, FormDefinition>> {
  const rows = await query<EventFormVersionRow>(
    "SELECT form_id, version, definition, created_by, created_at FROM event_form_versions WHERE form_id = ?",
    [formId],
  );
  const peta = new Map<number, FormDefinition>();
  for (const row of rows) {
    const def = readDefinition(row.definition);
    if (def) peta.set(row.version, def);
  }
  return peta;
}

/** Semua respons, terbaru lebih dulu. */
export async function getResponses(formId: string): Promise<FormResponseRow[]> {
  return query<FormResponseRow>(
    "SELECT * FROM form_responses WHERE form_id = ? ORDER BY submitted_at DESC, id DESC",
    [formId],
  );
}

export async function getResponseFiles(formId: string): Promise<FormResponseFileRow[]> {
  return query<FormResponseFileRow>(
    `SELECT f.* FROM form_response_files f
       JOIN form_responses r ON r.id = f.response_id
      WHERE r.form_id = ?
      ORDER BY f.created_at ASC`,
    [formId],
  );
}

/** Berkas milik formulir kegiatan tertentu (untuk route unduh admin). */
export async function getResponseFileForEvent(
  eventId: string,
  fileId: string,
): Promise<FormResponseFileRow | null> {
  return queryOne<FormResponseFileRow>(
    `SELECT f.* FROM form_response_files f
       JOIN form_responses r ON r.id = f.response_id
       JOIN event_forms ef ON ef.id = r.form_id
      WHERE ef.event_id = ? AND f.id = ?`,
    [eventId, fileId],
  );
}

// ---------------------------------------------------------------------------
// Tautan ubah jawaban (publik, berbasis token rahasia)
// ---------------------------------------------------------------------------

/** Mencari respons dari token tautan ubah. Token disimpan sebagai hash sha256. */
export async function cariResponsDariToken(
  token: string,
): Promise<{ response: FormResponseRow; files: FormResponseFileRow[] } | null> {
  if (!EDIT_TOKEN_PATTERN.test(token) || !isDatabaseConfigured()) return null;
  const response = await queryOne<FormResponseRow>("SELECT * FROM form_responses WHERE edit_token_hash = ?", [
    hashEditToken(token),
  ]);
  if (!response) return null;
  const files = await query<FormResponseFileRow>("SELECT * FROM form_response_files WHERE response_id = ?", [
    response.id,
  ]);
  return { response, files };
}

/** Data yang aman dikirim ke halaman ubah (tanpa IP, user agent, atau hash token). */
export type ResponsUntukUbah = {
  formId: string;
  email: string | null;
  answers: StoredAnswers;
  files: Array<{ id: string; questionId: string; name: string; size: number }>;
};

export async function dataUntukUbah(token: string): Promise<ResponsUntukUbah | null> {
  const hasil = await cariResponsDariToken(token);
  if (!hasil) return null;
  return {
    formId: hasil.response.form_id,
    email: hasil.response.respondent_email,
    answers: readAnswers(hasil.response.answers),
    files: hasil.files.map((f) => ({ id: f.id, questionId: f.question_id, name: f.original_name, size: f.size_bytes })),
  };
}

/**
 * Token anti-spam untuk halaman formulir (waktu render ditandatangani).
 * Null bila ADMIN_SECRET_KEY belum diisi - formulir lalu tidak menerima kiriman.
 * `mundurMs` memajukan waktu terbit (dipakai halaman ubah jawaban agar
 * pemeriksaan "terlalu cepat" tidak menghalangi orang yang hanya mengoreksi satu isian).
 */
export function buatTokenFormulir(form: Pick<EventFormRow, "id" | "version">, mundurMs = 0): string | null {
  const secret = getFormTokenSecret();
  if (!secret) return null;
  return signFormToken(deriveFormSecret(secret), form.id, form.version, Date.now() - mundurMs);
}
