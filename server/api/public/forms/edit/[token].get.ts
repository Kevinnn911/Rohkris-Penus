// File: server/api/public/forms/edit/[token].get.ts

import {
  createError,
  defineEventHandler,
  getQuery,
  getRouterParam,
  setResponseHeaders,
} from "h3";

import type { EventFormRow, EventRow } from "#shared/types/db";
import type { Answers } from "#shared/types/forms";
import { readCollectiveFromAnswers } from "#shared/utils/forms/collective";
import {
  computeSchoolOptions,
  isSchoolQuotaEnforced,
  parseSchoolQuotasConfig,
  readSchoolFromAnswers,
  resolveRegistrationType,
  type FormSubmissionMode,
} from "#shared/utils/forms/school-quota";
import { canEditResponse } from "#shared/utils/status";
import {
  buatTokenFormulir,
  cariResponsDariToken,
  getSchoolUsageCounts,
  readAnswers,
  readDefinition,
  summaryFromRow,
  toPublicFormSettings,
} from "~~/server/utils/data/forms";
import { queryOne } from "~~/server/utils/db";
import { ensureExtendedFormTicketSchema } from "~~/server/utils/db/ensure-collective-schema";
import { isDatabaseConfigured } from "~~/server/utils/env";
import { buildTicketPayloadsFromDb } from "~~/server/utils/forms/public-submit";
import { getTicketsByResponseId } from "~~/server/utils/tickets/data";

export default defineEventHandler(async (event) => {
  setResponseHeaders(event, {
    "Cache-Control": "private, no-store, max-age=0",
    "X-Robots-Tag": "noindex, nofollow",
  });

  if (!isDatabaseConfigured()) {
    throw createError({ statusCode: 404, statusMessage: "Tautan ubah jawaban tidak ditemukan" });
  }

  await ensureExtendedFormTicketSchema();

  const token = getRouterParam(event, "token") ?? "";
  const ditemukan = await cariResponsDariToken(token);
  if (!ditemukan) {
    throw createError({ statusCode: 404, statusMessage: "Tautan ubah jawaban tidak ditemukan" });
  }

  const form = await queryOne<EventFormRow>("SELECT * FROM event_forms WHERE id = ?", [
    ditemukan.response.form_id,
  ]);
  const eventRow = form
    ? await queryOne<EventRow>("SELECT * FROM events WHERE id = ? AND status = 'published'", [
        form.event_id,
      ])
    : null;
  const definition = form ? readDefinition(form.definition) : null;

  if (!form || !eventRow || eventRow.registration_mode !== "internal" || !definition) {
    throw createError({ statusCode: 404, statusMessage: "Formulir tidak ditemukan" });
  }

  const queryParams = getQuery(event);
  if (typeof queryParams.slug === "string" && queryParams.slug !== eventRow.slug) {
    throw createError({ statusCode: 404, statusMessage: "Kegiatan tidak ditemukan" });
  }

  const bolehUbah =
    Boolean(form.allow_edit) && canEditResponse({ ...eventRow, form: summaryFromRow(form) });
  const tokenForm = buatTokenFormulir(form, 5_000);

  const answersObj = readAnswers(ditemukan.response.answers);
  const initialCollective = readCollectiveFromAnswers(answersObj);
  const initialSchool = readSchoolFromAnswers(answersObj);
  const initialSchoolId = ditemukan.response.school_id ?? initialSchool?.id ?? null;
  const registrationType = resolveRegistrationType(form.registration_type, form.collective_enabled);
  const initialSubmissionMode: FormSubmissionMode =
    initialCollective || registrationType === "collective" ? "collective" : "individual";

  const schoolQuotaEnabled = Boolean(form.school_quota_enabled);
  const schoolQuotaEnforced = isSchoolQuotaEnforced(registrationType, schoolQuotaEnabled);
  const configuredSchools = schoolQuotaEnabled
    ? parseSchoolQuotasConfig(form.school_quotas_config)
    : [];
  const usedBySchool =
    schoolQuotaEnabled && configuredSchools.length > 0
      ? await getSchoolUsageCounts(form.id)
      : new Map<string, number>();

  // Kreditkan kembali jumlah peserta milik respons ini sendiri ke sekolahnya saat ini
  // agar dropdown menunjukkan sisa slot efektif yang tersedia bagi responden.
  if (initialSchoolId && usedBySchool.has(initialSchoolId)) {
    const ownCount = Math.max(1, Number(ditemukan.response.participant_count ?? 1));
    usedBySchool.set(initialSchoolId, Math.max(0, (usedBySchool.get(initialSchoolId) ?? 0) - ownCount));
  }
  const schools = computeSchoolOptions(configuredSchools, usedBySchool, schoolQuotaEnforced);

  const {
    _path: _ignoredPath,
    _collective: _ignoredCollective,
    _school: _ignoredSchool,
    ...initialAnswers
  } = answersObj;
  void _ignoredPath;
  void _ignoredCollective;
  void _ignoredSchool;

  const initialFiles: Record<string, Array<{ id: string; name: string; size: number }>> = {};
  for (const f of ditemukan.files) {
    (initialFiles[f.question_id] ??= []).push({
      id: f.id,
      name: f.original_name,
      size: f.size_bytes,
    });
  }

  const canEdit = Boolean(bolehUbah && tokenForm);
  const dbTickets = canEdit
    ? await getTicketsByResponseId(ditemukan.response.id).catch(() => [])
    : [];
  const tickets =
    canEdit && dbTickets.length > 0
      ? await buildTicketPayloadsFromDb(
          dbTickets,
          eventRow,
          answersObj,
          definition,
          ditemukan.response.respondent_email,
        ).catch(() => [])
      : [];

  return {
    event: eventRow,
    canEdit,
    form: {
      id: form.id,
      version: form.version,
      collectEmail: Boolean(form.collect_email),
      consentText: form.consent_text,
      allowEdit: Boolean(form.allow_edit),
      collectiveEnabled: registrationType !== "individual",
      registrationType,
      collectiveTicketMode: form.collective_ticket_mode ?? "group_single",
      collectiveMaxParticipants: form.collective_max_participants ?? 20,
      schoolQuotaEnabled,
      schoolQuotaEnforced,
      schools,
    },
    settings: canEdit ? toPublicFormSettings(form, eventRow.ticket_design) : null,
    definition: canEdit ? definition : null,
    token: canEdit ? tokenForm : null,
    response: canEdit
      ? {
          email: ditemukan.response.respondent_email ?? "",
          answers: initialAnswers as Answers,
          collective: initialCollective,
          schoolId: initialSchoolId,
          submissionMode: initialSubmissionMode,
          files: initialFiles,
        }
      : null,
    tickets,
  };
});
