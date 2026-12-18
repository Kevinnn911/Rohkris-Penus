// File: server/routes/admin/kegiatan/[id]/respons/csv.get.ts

import {
  defineEventHandler,
  getQuery,
  getRouterParam,
  setResponseHeader,
  setResponseHeaders,
  setResponseStatus,
  type H3Event,
} from "h3";

import { getAdminContext, hasRole } from "~~/server/utils/auth/guard";
import { getEventById } from "~~/server/utils/data/admin";
import {
  getFormByEventId,
  getFormVersions,
  getResponseFiles,
  getResponses,
  readAnswers,
  readDefinition,
} from "~~/server/utils/data/forms";
import { buildCsv, csvFileName, type CsvResponse } from "~~/server/utils/forms/csv";

/**
 * Unduh respons formulir sebagai CSV.
 * Route memeriksa sesi admin secara eksplisit; tanpa sesi admin hasilnya 404.
 * IP & user agent sengaja tidak ikut diekspor.
 */

function sendNotFound(event: H3Event): string {
  setResponseStatus(event, 404);
  setResponseHeader(event, "Content-Type", "text/plain; charset=utf-8");
  return "Tidak ditemukan";
}

export default defineEventHandler(async (event) => {
  const ctx = await getAdminContext(event);
  if (!ctx || !hasRole(ctx, "super_admin", "admin")) return sendNotFound(event);

  const id = getRouterParam(event, "id") ?? "";
  const [eventRow, form] = await Promise.all([getEventById(id), getFormByEventId(id)]);
  const definition = form ? readDefinition(form.definition) : null;
  if (!eventRow || !form || !definition) return sendNotFound(event);

  const [rows, files, versions] = await Promise.all([
    getResponses(form.id),
    getResponseFiles(form.id),
    getFormVersions(form.id),
  ]);
  const namaBerkas = new Map(files.map((f) => [f.id, { id: f.id, name: f.original_name }]));

  // CSV diurutkan dari yang paling awal, seperti spreadsheet Google Form.
  const data: CsvResponse[] = [...rows].reverse().map((r) => ({
    submittedAt: r.submitted_at,
    editedAt: r.edited_at,
    email: r.respondent_email,
    participantCount: Math.max(1, Number(r.participant_count ?? 1)),
    answers: readAnswers(r.answers),
    versionDefinition: versions.get(r.form_version) ?? null,
    files: namaBerkas,
  }));

  const queryParams = getQuery(event);
  const pemisah = queryParams.pemisah === "titikkoma" ? ";" : ",";
  const includeEmail = Boolean(form.collect_email) || rows.some((r) => Boolean(r.respondent_email));
  const includeSchool = Boolean(form.school_quota_enabled) || rows.some((r) => Boolean(r.school_id));
  const csv = buildCsv(definition, data, { delimiter: pemisah, includeEmail, includeSchool });
  const nama = csvFileName(eventRow.slug, new Date());

  setResponseStatus(event, 200);
  setResponseHeaders(event, {
    "Content-Type": "text/csv; charset=utf-8",
    "Content-Disposition": `attachment; filename="${nama}"`,
    "Cache-Control": "private, no-store, max-age=0",
    "X-Content-Type-Options": "nosniff",
  });

  return csv;
});
