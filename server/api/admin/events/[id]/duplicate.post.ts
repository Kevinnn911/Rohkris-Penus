// File: server/api/admin/events/[id]/duplicate.post.ts

import { defineEventHandler, getRouterParam } from "h3";

import type { EventFormRow, EventRow } from "#shared/types/db";
import { gagal, jejakPerubahan, pesanErrorDatabase, sukses } from "~~/server/utils/action-helpers";
import { assertSameOrigin } from "~~/server/utils/auth/csrf";
import { requireAdminForApi } from "~~/server/utils/auth/guard";
import { buildInsert, newId, transaction } from "~~/server/utils/db";
import { ensureExtendedFormTicketSchema } from "~~/server/utils/db/ensure-collective-schema";

function buildDuplicateTitle(originalTitle: string): string {
  const clean = originalTitle.trim().replace(/^Salinan\s*-\s*/i, "");
  return `Salinan - ${clean || "Kegiatan"}`.slice(0, 200);
}

function buildDuplicateSlugCandidate(originalSlug: string, attempt: number): string {
  const base = originalSlug
    .toLowerCase()
    .replace(/-salinan(-\d+)?$/, "")
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 96);
  const safeBase = base || "kegiatan";
  return attempt === 1 ? `${safeBase}-salinan` : `${safeBase}-salinan-${attempt}`;
}

/**
 * Menggandakan satu kegiatan beserta konfigurasi & pertanyaan formulir internalnya
 * (bila ada) ke dalam status draft baru tanpa menyalin respons pendaftar maupun E-Tiket.
 */
export default defineEventHandler(async (event) => {
  assertSameOrigin(event);
  const auth = await requireAdminForApi(event);
  await ensureExtendedFormTicketSchema();

  const sourceId = getRouterParam(event, "id") ?? "";
  if (!sourceId) {
    return gagal("Kegiatan tidak ditemukan.");
  }

  try {
    const outcome = await transaction(async (tx) => {
      const [source] = await tx.query<EventRow>("SELECT * FROM events WHERE id = ? LIMIT 1", [
        sourceId,
      ]);
      if (!source) {
        return null;
      }

      let nextSlug = buildDuplicateSlugCandidate(source.slug, 1);
      for (let attempt = 1; attempt <= 50; attempt += 1) {
        const candidate = buildDuplicateSlugCandidate(source.slug, attempt);
        const existing = await tx.query<{ id: string }>(
          "SELECT id FROM events WHERE slug = ? LIMIT 1",
          [candidate],
        );
        if (existing.length === 0) {
          nextSlug = candidate;
          break;
        }
        if (attempt === 50) {
          const fallbackBase = source.slug.slice(0, 86).replace(/-+$/g, "") || "kegiatan";
          nextSlug = `${fallbackBase}-salinan-${Date.now().toString(36)}`;
        }
      }

      const newEventId = newId();
      const eventInsert = buildInsert("events", {
        id: newEventId,
        title: buildDuplicateTitle(source.title),
        slug: nextSlug,
        category: source.category,
        summary: source.summary,
        description: source.description,
        cover_image_url: source.cover_image_url,
        cover_image_layout: source.cover_image_layout ?? null,
        start_at: source.start_at,
        end_at: source.end_at,
        location: source.location,
        event_mode: source.event_mode,
        registration_url: source.registration_url,
        registration_open_at: source.registration_open_at,
        registration_close_at: source.registration_close_at,
        registration_status: "not_open",
        registration_mode: source.registration_mode,
        ticket_design: source.ticket_design ?? "classic",
        cost_info: source.cost_info,
        dress_code: source.dress_code,
        participant_rules: source.participant_rules,
        contact_info: source.contact_info,
        resource_url: source.resource_url,
        is_featured: false,
        status: "draft",
        published_at: null,
        ...jejakPerubahan(auth, true),
      });
      await tx.execute(eventInsert.sql, eventInsert.params);

      const [sourceForm] = await tx.query<EventFormRow>(
        "SELECT * FROM event_forms WHERE event_id = ? LIMIT 1",
        [sourceId],
      );

      let copiedForm = false;
      if (sourceForm) {
        const newFormId = newId();
        const formInsert = buildInsert("event_forms", {
          id: newFormId,
          event_id: newEventId,
          definition: sourceForm.definition,
          definition_hash: sourceForm.definition_hash,
          version: 1,
          revision: 1,
          question_count: sourceForm.question_count,
          response_count: 0,
          quota: sourceForm.quota,
          collect_email: Boolean(sourceForm.collect_email),
          limit_one_per_email: Boolean(sourceForm.limit_one_per_email),
          allow_edit: Boolean(sourceForm.allow_edit),
          send_confirmation: Boolean(sourceForm.send_confirmation),
          confirmation_message: sourceForm.confirmation_message,
          consent_text: sourceForm.consent_text,
          ticket_enabled: Boolean(sourceForm.ticket_enabled),
          ticket_name_question_id: sourceForm.ticket_name_question_id,
          ticket_redemption_mode: sourceForm.ticket_redemption_mode ?? "flexible",
          ticket_benefits_config: sourceForm.ticket_benefits_config,
          whatsapp_enabled: Boolean(sourceForm.whatsapp_enabled),
          whatsapp_url: sourceForm.whatsapp_url ?? null,
          whatsapp_message: sourceForm.whatsapp_message ?? null,
          collective_enabled: Boolean(sourceForm.collective_enabled),
          registration_type: sourceForm.registration_type ?? "individual",
          collective_ticket_mode: sourceForm.collective_ticket_mode ?? "group_single",
          collective_max_participants: sourceForm.collective_max_participants ?? 20,
          collective_rep_phone_question_id: sourceForm.collective_rep_phone_question_id ?? null,
          collective_participants_question_id:
            sourceForm.collective_participants_question_id ?? null,
          school_quota_enabled: Boolean(sourceForm.school_quota_enabled),
          school_quotas_config: sourceForm.school_quotas_config ?? null,
          ...jejakPerubahan(auth, true),
        });
        await tx.execute(formInsert.sql, formInsert.params);

        await tx.execute(
          "INSERT INTO event_form_versions (form_id, version, definition, created_by) VALUES (?, 1, ?, ?)",
          [newFormId, sourceForm.definition, auth.admin.id],
        );
        copiedForm = true;
      }

      return { newEventId, copiedForm };
    });

    if (!outcome) {
      return gagal("Kegiatan tidak ditemukan.");
    }

    return sukses(
      outcome.copiedForm
        ? "Kegiatan beserta formulir internalnya berhasil diduplikasi sebagai draft."
        : "Kegiatan berhasil diduplikasi sebagai draft.",
      outcome.newEventId,
    );
  } catch (error) {
    return gagal(pesanErrorDatabase(error));
  }
});
