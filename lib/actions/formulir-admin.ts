// File: lib/actions/formulir-admin.ts

"use server";

import { createHash } from "node:crypto";

import { revalidatePath } from "next/cache";

import { gagal, pesanErrorDatabase, sukses, type ActionResult } from "@/lib/actions/helpers";
import { requireAdminForAction } from "@/lib/auth/guard";
import { readDefinition } from "@/lib/data/forms";
import { newId, transaction } from "@/lib/db";
import { ensureExtendedFormTicketSchema } from "@/lib/db/ensure-collective-schema";
import type { EventFormRow, FormResponseFileRow } from "@/lib/db/types";
import { countQuestions, formSettingsSchema, parseDefinition } from "@/lib/forms/definition-schema";
import { hapusBerkasFormulir, hapusFolderFormulir } from "@/lib/forms/storage";
import { allQuestions, type FormDefinition } from "@/lib/forms/types";
import {
  syncCollectiveTicketsForEventInTx,
  syncEventTicketBenefitsInTx,
} from "@/lib/tickets/data";

/**
 * Server Action panel admin untuk formulir internal.
 * Setiap aksi memeriksa sesi admin sendiri (requireAdminForAction).
 */

export type SimpanFormulirInput = {
  definition: unknown;
  settings: unknown;
  /** Revisi yang dimuat builder; 0 = formulir belum pernah disimpan. */
  revision: number;
};

export type SimpanFormulirResult =
  | { ok: true; message: string; revision: number; version: number }
  | {
      ok: false;
      message: string;
      issues?: Array<{ message: string; path: Array<string | number> }>;
      conflict?: boolean;
    };

/** Hash kanonik definisi: menentukan apakah isi formulir berubah (versi baru). */
function hashDefinisi(def: FormDefinition): string {
  return createHash("sha256").update(JSON.stringify(def)).digest("hex");
}

function revalidateFormulir(eventId: string) {
  revalidatePath(`/admin/kegiatan/${eventId}`, "layout");
  revalidatePath(`/admin/kegiatan/${eventId}/tiket`);
  revalidatePath(`/admin/kegiatan/${eventId}/scan`);
  revalidatePath("/admin/kegiatan");
  revalidatePath("/admin/desain-tiket");
  revalidatePath("/tiket/[code]", "page");
  revalidatePath("/kegiatan/[slug]", "page");
  revalidatePath("/kegiatan");
  revalidatePath("/jadwal");
  revalidatePath("/", "page");
}

export async function simpanFormulir(eventId: string, input: SimpanFormulirInput): Promise<SimpanFormulirResult> {
  const auth = await requireAdminForAction();
  if (!auth.ok) return { ok: false, message: auth.message };

  const def = parseDefinition(input.definition);
  if (!def.ok) {
    return { ok: false, message: "Periksa kembali pertanyaan yang ditandai.", issues: def.issues };
  }
  const settings = formSettingsSchema.safeParse(input.settings);
  if (!settings.success) {
    return {
      ok: false,
      message: settings.error.issues[0]?.message ?? "Pengaturan formulir tidak valid.",
      issues: settings.error.issues.map((i) => ({
        message: i.message,
        path: ["settings", ...i.path.map((p) => (typeof p === "symbol" ? String(p) : p))],
      })),
    };
  }

  const definition = def.definition;
  const s = settings.data;
  const json = JSON.stringify(definition);
  const hash = hashDefinisi(definition);
  const adminId = auth.context.admin.id;

  try {
    await ensureExtendedFormTicketSchema();

    const hasil = await transaction(async (tx) => {
      const [eventRow] = await tx.query<{ id: string; slug: string }>(
        "SELECT id, slug FROM events WHERE id = ?",
        [eventId],
      );
      if (!eventRow) return { ok: false, message: "Kegiatan tidak ditemukan." } as const;

      if (s.ticketDesign) {
        await tx.execute("UPDATE events SET ticket_design = ?, updated_by = ? WHERE id = ?", [
          s.ticketDesign,
          adminId,
          eventId,
        ]);
      }

      const [lama] = await tx.query<EventFormRow>(
        "SELECT * FROM event_forms WHERE event_id = ? FOR UPDATE",
        [eventId],
      );

      const kolom = {
        question_count: countQuestions(definition),
        quota: s.quota,
        collect_email: s.collectEmail ? 1 : 0,
        limit_one_per_email: s.limitOnePerEmail ? 1 : 0,
        allow_edit: s.allowEdit ? 1 : 0,
        send_confirmation: s.sendConfirmation ? 1 : 0,
        confirmation_message: s.confirmationMessage,
        consent_text: s.consentText,
        ticket_enabled: s.ticketEnabled ? 1 : 0,
        ticket_name_question_id: s.ticketNameQuestionId ?? null,
        ticket_redemption_mode: s.ticketRedemptionMode ?? "flexible",
        ticket_benefits_config: JSON.stringify(s.ticketBenefitsConfig ?? []),
        whatsapp_enabled: s.whatsappEnabled ? 1 : 0,
        whatsapp_url: s.whatsappUrl ?? null,
        whatsapp_message: s.whatsappMessage ?? null,
        collective_enabled: s.collectiveEnabled ? 1 : 0,
        collective_ticket_mode: s.collectiveTicketMode ?? "group_single",
        collective_max_participants: s.collectiveMaxParticipants ?? 20,
        collective_rep_phone_question_id: s.collectiveRepPhoneQuestionId ?? null,
        collective_participants_question_id: s.collectiveParticipantsQuestionId ?? null,
      };

      if (!lama) {
        if (input.revision !== 0) {
          return { ok: false, conflict: true, message: "Formulir ini sudah dihapus. Muat ulang halaman." } as const;
        }
        const formId = newId();
        await tx.execute(
          `INSERT INTO event_forms
             (id, event_id, definition, definition_hash, version, revision, question_count, quota,
              collect_email, limit_one_per_email, allow_edit, send_confirmation, confirmation_message,
              consent_text, ticket_enabled, ticket_name_question_id, ticket_redemption_mode,
              ticket_benefits_config, whatsapp_enabled, whatsapp_url, whatsapp_message,
              collective_enabled, collective_ticket_mode, collective_max_participants,
              collective_rep_phone_question_id, collective_participants_question_id,
              created_by, updated_by)
           VALUES (?, ?, ?, ?, 1, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            formId,
            eventId,
            json,
            hash,
            kolom.question_count,
            kolom.quota,
            kolom.collect_email,
            kolom.limit_one_per_email,
            kolom.allow_edit,
            kolom.send_confirmation,
            kolom.confirmation_message,
            kolom.consent_text,
            kolom.ticket_enabled,
            kolom.ticket_name_question_id,
            kolom.ticket_redemption_mode,
            kolom.ticket_benefits_config,
            kolom.whatsapp_enabled,
            kolom.whatsapp_url,
            kolom.whatsapp_message,
            kolom.collective_enabled,
            kolom.collective_ticket_mode,
            kolom.collective_max_participants,
            kolom.collective_rep_phone_question_id,
            kolom.collective_participants_question_id,
            adminId,
            adminId,
          ],
        );
        await tx.execute(
          "INSERT INTO event_form_versions (form_id, version, definition, created_by) VALUES (?, 1, ?, ?)",
          [formId, json, adminId],
        );
        return { ok: true, message: "Formulir disimpan.", revision: 1, version: 1 } as const;
      }

      if (lama.revision !== input.revision) {
        return {
          ok: false,
          conflict: true,
          message: "Formulir baru saja diubah admin lain. Muat ulang halaman agar perubahan tidak saling menimpa.",
        } as const;
      }

      if (lama.response_count > 0) {
        const sebelumnya = readDefinition(lama.definition);
        if (sebelumnya) {
          const tipeLama = new Map(allQuestions(sebelumnya).map((q) => [q.id, q.kind]));
          for (const q of allQuestions(definition)) {
            const k = tipeLama.get(q.id);
            if (k && k !== q.kind) {
              return {
                ok: false,
                message: `Jenis pertanyaan "${q.title}" tidak bisa diubah karena sudah ada respons. Buat pertanyaan baru sebagai gantinya.`,
              } as const;
            }
          }
        }
      }

      const berubah = lama.definition_hash !== hash;
      const versi = berubah ? lama.version + 1 : lama.version;
      const revisi = lama.revision + 1;

      await tx.execute(
        `UPDATE event_forms SET definition = ?, definition_hash = ?, version = ?, revision = ?,
            question_count = ?, quota = ?, collect_email = ?, limit_one_per_email = ?, allow_edit = ?,
            send_confirmation = ?, confirmation_message = ?, consent_text = ?,
            ticket_enabled = ?, ticket_name_question_id = ?, ticket_redemption_mode = ?,
            ticket_benefits_config = ?, whatsapp_enabled = ?, whatsapp_url = ?, whatsapp_message = ?,
            collective_enabled = ?, collective_ticket_mode = ?, collective_max_participants = ?,
            collective_rep_phone_question_id = ?, collective_participants_question_id = ?,
            updated_by = ?
          WHERE id = ?`,
        [
          json,
          hash,
          versi,
          revisi,
          kolom.question_count,
          kolom.quota,
          kolom.collect_email,
          kolom.limit_one_per_email,
          kolom.allow_edit,
          kolom.send_confirmation,
          kolom.confirmation_message,
          kolom.consent_text,
          kolom.ticket_enabled,
          kolom.ticket_name_question_id,
          kolom.ticket_redemption_mode,
          kolom.ticket_benefits_config,
          kolom.whatsapp_enabled,
          kolom.whatsapp_url,
          kolom.whatsapp_message,
          kolom.collective_enabled,
          kolom.collective_ticket_mode,
          kolom.collective_max_participants,
          kolom.collective_rep_phone_question_id,
          kolom.collective_participants_question_id,
          adminId,
          lama.id,
        ],
      );
      if (berubah) {
        await tx.execute(
          "INSERT INTO event_form_versions (form_id, version, definition, created_by) VALUES (?, ?, ?, ?)",
          [lama.id, versi, json, adminId],
        );
      }

      // Sinkronkan perubahan Mode Kolektif (perwakilan, daftar peserta lama/baru, jumlah peserta)
      await syncCollectiveTicketsForEventInTx(tx, {
        eventId,
        eventSlug: eventRow.slug,
        formId: lama.id,
        definition,
        ticketEnabled: s.ticketEnabled,
        ticketNameQuestionId: s.ticketNameQuestionId ?? null,
        collectiveEnabled: s.collectiveEnabled,
        collectiveTicketMode: s.collectiveTicketMode,
        collectiveRepPhoneQuestionId: s.collectiveRepPhoneQuestionId,
        collectiveParticipantsQuestionId: s.collectiveParticipantsQuestionId,
        benefits: s.ticketBenefitsConfig ?? [],
        makeId: newId,
      });

      // Sinkronkan konfigurasi kupon terbaru ke seluruh tiket yang telah terbit
      await syncEventTicketBenefitsInTx(tx, eventId, s.ticketBenefitsConfig ?? [], newId);

      return { ok: true, message: "Formulir disimpan.", revision: revisi, version: versi } as const;
    });

    if (hasil.ok) revalidateFormulir(eventId);
    return hasil;
  } catch (error) {
    return { ok: false, message: pesanErrorDatabase(error) };
  }
}

/** Menghapus satu respons (beserta berkasnya). */
export async function hapusRespons(eventId: string, responseId: string): Promise<ActionResult> {
  const auth = await requireAdminForAction();
  if (!auth.ok) return gagal(auth.message);

  try {
    await ensureExtendedFormTicketSchema();

    const hasil = await transaction(async (tx) => {
      const [form] = await tx.query<Pick<EventFormRow, "id">>(
        "SELECT id FROM event_forms WHERE event_id = ? FOR UPDATE",
        [eventId],
      );
      if (!form) return null;
      const files = await tx.query<Pick<FormResponseFileRow, "storage_key">>(
        `SELECT f.storage_key FROM form_response_files f
           JOIN form_responses r ON r.id = f.response_id
          WHERE r.id = ? AND r.form_id = ?`,
        [responseId, form.id],
      );
      const n = await tx.execute("DELETE FROM form_responses WHERE id = ? AND form_id = ?", [responseId, form.id]);
      if (n === 0) return null;
      await hitungUlang(tx, form.id);
      return { formId: form.id, keys: files.map((f) => f.storage_key) };
    });
    if (!hasil) return gagal("Respons tidak ditemukan.");
    await hapusBerkasFormulir(hasil.keys);
    await hapusFolderFormulir(hasil.formId, responseId);
  } catch (error) {
    return gagal(pesanErrorDatabase(error));
  }

  revalidateFormulir(eventId);
  return sukses("Respons dihapus.");
}

/** Menghapus SEMUA respons formulir sebuah kegiatan. */
export async function hapusSemuaRespons(eventId: string): Promise<ActionResult> {
  const auth = await requireAdminForAction();
  if (!auth.ok) return gagal(auth.message);

  let formId: string | null = null;
  try {
    formId = await transaction(async (tx) => {
      const [form] = await tx.query<Pick<EventFormRow, "id">>(
        "SELECT id FROM event_forms WHERE event_id = ? FOR UPDATE",
        [eventId],
      );
      if (!form) return null;
      await tx.execute("DELETE FROM form_responses WHERE form_id = ?", [form.id]);
      await tx.execute("UPDATE event_forms SET response_count = 0 WHERE id = ?", [form.id]);
      return form.id;
    });
  } catch (error) {
    return gagal(pesanErrorDatabase(error));
  }
  if (!formId) return gagal("Formulir tidak ditemukan.");

  await hapusFolderFormulir(formId);
  revalidateFormulir(eventId);
  return sukses("Semua respons dihapus.");
}

/** Menyelaraskan response_count dengan total kepala peserta di form_responses. */
async function hitungUlang(
  tx: { execute(sql: string, params?: ReadonlyArray<unknown>): Promise<number> },
  formId: string,
) {
  await tx.execute(
    "UPDATE event_forms SET response_count = (SELECT COALESCE(SUM(participant_count), 0) FROM form_responses WHERE form_id = ?) WHERE id = ?",
    [formId, formId],
  );
}
