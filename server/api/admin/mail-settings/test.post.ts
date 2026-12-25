// File: server/api/admin/mail-settings/test.post.ts

import { defineEventHandler } from "h3";
import { z } from "zod";

import { gagal } from "~~/server/utils/action-helpers";
import { flattenZodFieldErrors } from "~~/server/utils/admin/content-payload";
import { assertSameOrigin } from "~~/server/utils/auth/csrf";
import { requireRolesForApi } from "~~/server/utils/auth/guard";
import { getSiteSettings } from "~~/server/utils/data/public";
import { verifyAndSendTestEmail } from "~~/server/utils/email/mailer";
import { parseJsonOrFormBody, readBodyString } from "~~/server/utils/http";

const testEmailSchema = z.object({
  to: z.email({ error: "Masukkan alamat email tujuan yang valid." }).max(254),
});

export default defineEventHandler(async (event) => {
  assertSameOrigin(event);
  await requireRolesForApi(event, "super_admin", "admin");

  const raw = await parseJsonOrFormBody<Record<string, unknown>>(event);
  const parsed = testEmailSchema.safeParse({
    to: readBodyString(raw, "to").trim(),
  });
  if (!parsed.success) {
    return gagal("Periksa alamat email tujuan uji coba.", flattenZodFieldErrors(parsed.error));
  }

  const settings = await getSiteSettings();
  return verifyAndSendTestEmail({
    to: parsed.data.to,
    siteName: settings.site_name ?? "Rohkris SMK Plus Pelita Nusantara",
  });
});
