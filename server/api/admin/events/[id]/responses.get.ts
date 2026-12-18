// File: server/api/admin/events/[id]/responses.get.ts

import { createError, defineEventHandler, getRouterParam } from "h3";

import {
  isSchoolQuotaEnforced,
  parseSchoolQuotasConfig,
  readSchoolFromAnswers,
  resolveRegistrationType,
  type SchoolResponseSummary,
} from "#shared/utils/forms/school-quota";
import { summarize } from "#shared/utils/forms/summary";
import { requireAdminForApi } from "~~/server/utils/auth/guard";
import { getEventById } from "~~/server/utils/data/admin";
import {
  getFormByEventId,
  getFormVersions,
  getResponseFiles,
  getResponses,
  readAnswers,
  readDefinition,
} from "~~/server/utils/data/forms";

export default defineEventHandler(async (event) => {
  await requireAdminForApi(event);

  const id = getRouterParam(event, "id") ?? "";
  const [eventRow, form] = await Promise.all([getEventById(id), getFormByEventId(id)]);
  if (!eventRow) {
    throw createError({ statusCode: 404, statusMessage: "Kegiatan tidak ditemukan" });
  }

  const definition = form ? readDefinition(form.definition) : null;
  if (!form || !definition) {
    return {
      event: eventRow,
      hasForm: false,
      form: null,
      definition: null,
      responses: [],
      versions: {},
      summaries: [],
      schoolSummaries: [],
      total: 0,
      totalPeserta: 0,
    };
  }

  const [rows, files, versions] = await Promise.all([
    getResponses(form.id),
    getResponseFiles(form.id),
    getFormVersions(form.id),
  ]);

  const parsedResponses = rows.map((r) => ({ row: r, answers: readAnswers(r.answers) }));
  const total = parsedResponses.length;
  const totalPeserta = rows.reduce(
    (sum, r) => sum + Math.max(1, Number(r.participant_count ?? 1)),
    0,
  );

  const filesByResponseId = new Map<
    string,
    Array<{ id: string; questionId: string; name: string; size: number; mime: string }>
  >();
  for (const f of files) {
    const list = filesByResponseId.get(f.response_id) ?? [];
    list.push({
      id: f.id,
      questionId: f.question_id,
      name: f.original_name,
      size: f.size_bytes,
      mime: f.mime,
    });
    filesByResponseId.set(f.response_id, list);
  }

  const registrationType = resolveRegistrationType(form.registration_type, form.collective_enabled);
  const schoolQuotaEnabled = Boolean(form.school_quota_enabled);
  const schoolQuotaEnforced = isSchoolQuotaEnforced(registrationType, schoolQuotaEnabled);
  const configuredSchools = parseSchoolQuotasConfig(form.school_quotas_config);

  const usedBySchoolId = new Map<string, { used: number; submissions: number; fallbackName: string }>();
  for (const { row, answers } of parsedResponses) {
    const sch = readSchoolFromAnswers(answers);
    const sid = row.school_id ?? sch?.id ?? null;
    if (!sid) continue;
    const count = Math.max(1, Number(row.participant_count ?? 1));
    const prev = usedBySchoolId.get(sid);
    if (prev) {
      prev.used += count;
      prev.submissions += 1;
    } else {
      usedBySchoolId.set(sid, {
        used: count,
        submissions: 1,
        fallbackName: sch?.name ?? sid,
      });
    }
  }

  const schoolSummaries: SchoolResponseSummary[] = [];
  const seenSchoolIds = new Set<string>();
  if (schoolQuotaEnabled || usedBySchoolId.size > 0) {
    for (const s of configuredSchools) {
      const stats = usedBySchoolId.get(s.id);
      const used = stats?.used ?? 0;
      const quota = schoolQuotaEnforced ? s.quota : null;
      schoolSummaries.push({
        id: s.id,
        name: s.name,
        quota,
        used,
        remaining: quota !== null ? Math.max(0, quota - used) : null,
        submissions: stats?.submissions ?? 0,
      });
      seenSchoolIds.add(s.id);
    }
    for (const [sid, stats] of usedBySchoolId.entries()) {
      if (seenSchoolIds.has(sid)) continue;
      schoolSummaries.push({
        id: sid,
        name: stats.fallbackName,
        quota: null,
        used: stats.used,
        remaining: null,
        submissions: stats.submissions,
        removed: true,
      });
    }
  }

  return {
    event: eventRow,
    hasForm: true,
    form: {
      id: form.id,
      quota: form.quota,
      responseCount: Number(form.response_count ?? 0),
      collectiveEnabled: registrationType !== "individual",
    },
    definition,
    responses: parsedResponses.map(({ row, answers }) => ({
      id: row.id,
      formVersion: row.form_version,
      participantCount: Math.max(1, Number(row.participant_count ?? 1)),
      email: row.respondent_email,
      submittedAt: row.submitted_at,
      editedAt: row.edited_at,
      editCount: row.edit_count,
      emailStatus: row.email_status,
      answers,
      files: filesByResponseId.get(row.id) ?? [],
    })),
    versions: Object.fromEntries(versions.entries()),
    summaries: summarize(
      definition,
      parsedResponses.map((r) => r.answers),
    ),
    schoolSummaries,
    total,
    totalPeserta,
  };
});
