// File: server/api/admin/settings.put.ts

import { defineEventHandler } from "h3";

import { siteSettingsSchema } from "#shared/utils/validation";
import { gagal, pesanErrorDatabase, sukses } from "~~/server/utils/action-helpers";
import { flattenZodFieldErrors } from "~~/server/utils/admin/content-payload";
import { assertSameOrigin } from "~~/server/utils/auth/csrf";
import { requireRolesForApi } from "~~/server/utils/auth/guard";
import { newId, transaction } from "~~/server/utils/db";
import { parseJsonOrFormBody, readBodyString } from "~~/server/utils/http";

const KUNCI_PENGATURAN = [
  "site_tagline",
  "site_description",
  "contact_email",
  "contact_phone",
  "school_info",
  "instagram_url",
  "youtube_url",
  "tiktok_url",
  "whatsapp_url",
  "footer_note",
  "about_vision",
  "about_mission",
  "about_values",
  "about_body",
] as const;

export default defineEventHandler(async (event) => {
  assertSameOrigin(event);
  const auth = await requireRolesForApi(event, "super_admin", "admin");

  const raw = await parseJsonOrFormBody<Record<string, unknown>>(event);
  const mentah = Object.fromEntries(
    KUNCI_PENGATURAN.map((kunci) => [kunci, readBodyString(raw, kunci)]),
  );

  const hasil = siteSettingsSchema.safeParse(mentah);
  if (!hasil.success) {
    return gagal("Periksa kembali isian yang ditandai.", flattenZodFieldErrors(hasil.error));
  }

  try {
    await transaction(async (conn) => {
      for (const kunci of KUNCI_PENGATURAN) {
        await conn.execute(
          `INSERT INTO site_settings (id, \`key\`, value, updated_by) VALUES (?, ?, ?, ?)
             ON DUPLICATE KEY UPDATE value = VALUES(value), updated_by = VALUES(updated_by)`,
          [newId(), kunci, hasil.data[kunci] ?? "", auth.admin.id],
        );
      }
    });
  } catch (error) {
    return gagal(pesanErrorDatabase(error));
  }

  return sukses("Pengaturan situs berhasil disimpan.");
});
