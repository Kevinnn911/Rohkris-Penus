// File: server/api/admin/events/[id]/form.put.ts

import { createHash } from "node:crypto";

import { defineEventHandler, getRouterParam } from "h3";

import type { EventFormRow } from "#shared/types/db";
import { allQuestions, type FormDefinition } from "#shared/types/forms";
import { countQuestions, formSettingsSchema, parseDefinition } from "#shared/utils/forms/definition-schema";
import { pesanErrorDatabase } from "~~/server/utils/action-helpers";
import { assertSameOrigin } from "~~/server/utils/auth/csrf";
import { requireRolesForApi } from "~~/server/utils/auth/guard";
import { readDefinition } from "~~/server/utils/data/forms";
import { newId, transaction } from "~~/server/utils/db";
import { ensureExtendedFormTicketSchema } from "~~/server/utils/db/ensure-collective-schema";
import { parseJsonOrFormBody } from "~~/server/utils/http";
import {
  syncCollectiveTicketsForEventInTx,
  syncEventTicketBenefitsInTx,
} from "~~/server/utils/tickets/sync";

export type SimpanFormulirResult =
  | { ok: true; message: string; revision: number; version: number }
  | {
      ok: false;
      message: string;
      issues?: Array<{ message: string; path: Array<string | number> }>;
      conflict?: boolean;
    };

function hashDefinisi(def: FormDefinition): string {
  return createHash("sha256").update(JSON.stringify(def)).digest("hex");
}

export default defineEventHandler(async (event): Promise<SimpanFormulirResult> => {
  assertSameOrigin(event);
  const auth = await requireRolesForApi(event, "super_admin", "admin");

  const eventId = getRouterParam(event, "id") ?? "";
  const raw = await parseJsonOrFormBody<Record<string, unknown>>(event);
  const revisionInput =
    typeof raw.revision === "number" ? raw.revision : Number(raw.revision ?? 0);

  const def = parseDefinition(raw.definition);
  if (!def.ok) {
    return { ok: false, message: "Periksa kembali pertanyaan yang ditandai.", issues: def.issues };
  }

  const settings = formSettingsSchema.safeParse(raw.settings);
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
  const adminId = auth.admin.id;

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
        collective_enabled: s.registrationType !== "individual" ? 1 : 0,
        registration_type: s.registrationType,
        collective_ticket_mode: s.collectiveTicketMode ?? "group_single",
        collective_max_participants: s.collectiveMaxParticipants ?? 20,
        collective_rep_phone_question_id: s.collectiveRepPhoneQuestionId ?? null,
        collective_participants_question_id: s.collectiveParticipantsQuestionId ?? null,
        school_quota_enabled: s.schoolQuotaEnabled ? 1 : 0,
        school_quotas_config: JSON.stringify(s.schoolQuotasConfig ?? []),
      };

      if (!lama) {
        if (revisionInput !== 0) {
          return {
            ok: false,
            conflict: true,
            message: "Formulir ini sudah dihapus. Muat ulang halaman.",
          } as const;
        }
        const formId = newId();
        await tx.execute(
          `INSERT INTO event_forms
             (id, event_id, definition, definition_hash, version, revision, question_count, quota,
              collect_email, limit_one_per_email, allow_edit, send_confirmation, confirmation_message,
              consent_text, ticket_enabled, ticket_name_question_id, ticket_redemption_mode,
              ticket_benefits_config, whatsapp_enabled, whatsapp_url, whatsapp_message,
              collective_enabled, registration_type, collective_ticket_mode, collective_max_participants,
              collective_rep_phone_question_id, collective_participants_question_id,
              school_quota_enabled, school_quotas_config,
              created_by, updated_by)
           VALUES (?, ?, ?, ?, 1, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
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
            kolom.registration_type,
            kolom.collective_ticket_mode,
            kolom.collective_max_participants,
            kolom.collective_rep_phone_question_id,
            kolom.collective_participants_question_id,
            kolom.school_quota_enabled,
            kolom.school_quotas_config,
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

      if (lama.revision !== revisionInput) {
        return {
          ok: false,
          conflict: true,
          message:
            "Formulir baru saja diubah admin lain. Muat ulang halaman agar perubahan tidak saling menimpa.",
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

      const oldTicketMode = lama.collective_ticket_mode ?? "group_single";
      const newTicketMode = s.collectiveTicketMode ?? "group_single";
      if (lama.response_count > 0 && oldTicketMode !== newTicketMode) {
        const [activeCheckins] = await tx.query<{ n: number }>(
          `SELECT COUNT(*) AS n
             FROM event_tickets t
            WHERE t.event_id = ?
              AND (
                t.checkin_status = 'attended'
                OR EXISTS (SELECT 1 FROM ticket_participants tp WHERE tp.ticket_id = t.id AND tp.checkin_status = 'attended')
                OR EXISTS (SELECT 1 FROM ticket_benefits tb WHERE tb.ticket_id = t.id AND (tb.status = 'claimed' OR tb.claimed_qty > 0))
              )`,
          [eventId],
        );
        if (Number(activeCheckins?.n ?? 0) > 0) {
          return {
            ok: false,
            message:
              "Model penerbitan E-Tiket rombongan tidak dapat diubah karena sudah ada peserta yang melakukan check-in atau menukar kupon.",
          } as const;
        }
      }

      const berubah = lama.definition_hash !== hash;
      const versi = berubah ? lama.version + 1 : lama.version;
      const revisi = lama.revision + 1;

      const benefitsChanged =
        (lama.ticket_benefits_config ?? "[]") !== kolom.ticket_benefits_config;
      const collectiveConfigChanged =
        Boolean(lama.ticket_enabled) !== Boolean(s.ticketEnabled) ||
        (lama.ticket_name_question_id ?? null) !== kolom.ticket_name_question_id ||
        Boolean(lama.collective_enabled) !== Boolean(s.collectiveEnabled) ||
        oldTicketMode !== newTicketMode ||
        (lama.collective_rep_phone_question_id ?? null) !==
          kolom.collective_rep_phone_question_id ||
        (lama.collective_participants_question_id ?? null) !==
          kolom.collective_participants_question_id;

      await tx.execute(
        `UPDATE event_forms SET definition = ?, definition_hash = ?, version = ?, revision = ?,
            question_count = ?, quota = ?, collect_email = ?, limit_one_per_email = ?, allow_edit = ?,
            send_confirmation = ?, confirmation_message = ?, consent_text = ?,
            ticket_enabled = ?, ticket_name_question_id = ?, ticket_redemption_mode = ?,
            ticket_benefits_config = ?, whatsapp_enabled = ?, whatsapp_url = ?, whatsapp_message = ?,
            collective_enabled = ?, registration_type = ?, collective_ticket_mode = ?, collective_max_participants = ?,
            collective_rep_phone_question_id = ?, collective_participants_question_id = ?,
            school_quota_enabled = ?, school_quotas_config = ?,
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
          kolom.registration_type,
          kolom.collective_ticket_mode,
          kolom.collective_max_participants,
          kolom.collective_rep_phone_question_id,
          kolom.collective_participants_question_id,
          kolom.school_quota_enabled,
          kolom.school_quotas_config,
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

      if (collectiveConfigChanged) {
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
      }

      if (benefitsChanged || collectiveConfigChanged) {
        await syncEventTicketBenefitsInTx(tx, eventId, s.ticketBenefitsConfig ?? [], newId);
      }

      return { ok: true, message: "Formulir disimpan.", revision: revisi, version: versi } as const;
    });

    return hasil;
  } catch (error) {
    return { ok: false, message: pesanErrorDatabase(error) };
  }
});
