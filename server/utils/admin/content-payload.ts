// File: server/utils/admin/content-payload.ts

import { z } from "zod";

import type { AdminRole } from "#shared/types/db";
import { fromDatetimeLocalValue } from "#shared/utils/date";
import type {
  announcementFormSchema,
  eventFormSchema,
  mediaFormSchema,
  newsFormSchema,
} from "#shared/utils/validation";
import { queryOne, transaction } from "~~/server/utils/db";
import { readBodyBoolean, readBodyString } from "~~/server/utils/http";

export const LAST_SUPER_ADMIN_ERR = "SUPER_ADMIN_TERAKHIR";
export const ADMIN_NOT_FOUND_ERR = "ADMIN_TIDAK_DITEMUKAN";

export function parseEventBody(raw: Record<string, unknown>) {
  return {
    title: readBodyString(raw, "title"),
    slug: readBodyString(raw, "slug"),
    category: readBodyString(raw, "category", "Lainnya"),
    summary: readBodyString(raw, "summary"),
    description: readBodyString(raw, "description"),
    cover_image_url: readBodyString(raw, "cover_image_url"),
    cover_image_layout: raw.cover_image_layout ?? null,
    start_at: readBodyString(raw, "start_at"),
    end_at: readBodyString(raw, "end_at"),
    location: readBodyString(raw, "location"),
    event_mode: readBodyString(raw, "event_mode", "tbd"),
    registration_url: readBodyString(raw, "registration_url"),
    registration_open_at: readBodyString(raw, "registration_open_at"),
    registration_close_at: readBodyString(raw, "registration_close_at"),
    registration_status: readBodyString(raw, "registration_status", "not_open"),
    registration_mode: readBodyString(raw, "registration_mode", "external"),
    ticket_design: readBodyString(raw, "ticket_design", "classic"),
    cost_info: readBodyString(raw, "cost_info"),
    dress_code: readBodyString(raw, "dress_code"),
    participant_rules: readBodyString(raw, "participant_rules"),
    contact_info: readBodyString(raw, "contact_info"),
    resource_url: readBodyString(raw, "resource_url"),
    is_featured: readBodyBoolean(raw, "is_featured"),
    status: readBodyString(raw, "status", "draft"),
  };
}

export function eventToDbRow(parsed: z.output<typeof eventFormSchema>) {
  return {
    title: parsed.title,
    slug: parsed.slug,
    category: parsed.category,
    summary: parsed.summary,
    description: parsed.description,
    cover_image_url: parsed.cover_image_url,
    cover_image_layout: parsed.cover_image_layout ?? null,
    start_at: fromDatetimeLocalValue(parsed.start_at),
    end_at: fromDatetimeLocalValue(parsed.end_at),
    location: parsed.location,
    event_mode: parsed.event_mode,
    registration_url: parsed.registration_url,
    registration_open_at: fromDatetimeLocalValue(parsed.registration_open_at),
    registration_close_at: fromDatetimeLocalValue(parsed.registration_close_at),
    registration_status: parsed.registration_status,
    registration_mode: parsed.registration_mode,
    ticket_design: parsed.ticket_design,
    cost_info: parsed.cost_info,
    dress_code: parsed.dress_code,
    participant_rules: parsed.participant_rules,
    contact_info: parsed.contact_info,
    resource_url: parsed.resource_url,
    is_featured: parsed.is_featured,
    status: parsed.status,
  };
}

export function parseMediaBody(raw: Record<string, unknown>) {
  return {
    title: readBodyString(raw, "title"),
    caption: readBodyString(raw, "caption"),
    alt_text: readBodyString(raw, "alt_text"),
    media_url: readBodyString(raw, "media_url"),
    media_type: readBodyString(raw, "media_type", "image"),
    event_id: readBodyString(raw, "event_id"),
    taken_at: readBodyString(raw, "taken_at"),
    sort_order: readBodyString(raw, "sort_order", "0"),
    status: readBodyString(raw, "status", "draft"),
  };
}

export function parseNewsBody(raw: Record<string, unknown>) {
  return {
    title: readBodyString(raw, "title"),
    slug: readBodyString(raw, "slug"),
    excerpt: readBodyString(raw, "excerpt"),
    body: readBodyString(raw, "body"),
    cover_image_url: readBodyString(raw, "cover_image_url"),
    cover_image_layout: raw.cover_image_layout ?? null,
    event_id: readBodyString(raw, "event_id"),
    status: readBodyString(raw, "status", "draft"),
  };
}

export function parseAnnouncementBody(raw: Record<string, unknown>) {
  return {
    title: readBodyString(raw, "title"),
    body: readBodyString(raw, "body"),
    starts_at: readBodyString(raw, "starts_at"),
    ends_at: readBodyString(raw, "ends_at"),
    priority: readBodyString(raw, "priority", "0"),
    status: readBodyString(raw, "status", "draft"),
  };
}

export function flattenZodFieldErrors(error: z.ZodError): Record<string, string[]> {
  const { fieldErrors } = z.flattenError(error);
  return fieldErrors as Record<string, string[]>;
}

/** published_at pertama kali dipertahankan; diisi saat pertama diterbitkan. */
export async function resolvePublishedAt(
  table: "events" | "news_posts",
  id: string,
  status: string,
  nowValue: string,
): Promise<string | null> {
  const sql =
    table === "events"
      ? "SELECT published_at FROM events WHERE id = ?"
      : "SELECT published_at FROM news_posts WHERE id = ?";
  const sebelumnya = await queryOne<{ published_at: string | null }>(sql, [id]);
  if (status === "published") return sebelumnya?.published_at ?? nowValue;
  return sebelumnya?.published_at ?? null;
}

export async function updateAdminWithGuard(
  id: string,
  kolom: { is_active?: boolean; role?: AdminRole },
): Promise<void> {
  await transaction(async (conn) => {
    const existing = await conn.query<{ id: string }>(
      "SELECT id FROM admin_users WHERE id = ? FOR UPDATE",
      [id],
    );
    if (existing.length === 0) {
      throw new Error(ADMIN_NOT_FOUND_ERR);
    }

    const adminPenuhAktif = await conn.query<{ id: string }>(
      "SELECT id FROM admin_users WHERE role IN ('super_admin', 'admin') AND is_active = 1 FOR UPDATE",
    );
    const daftarAdminPenuh = adminPenuhAktif.map((row) => row.id);

    const kehilanganAksesPenuh =
      daftarAdminPenuh.includes(id) &&
      (kolom.is_active === false ||
        (kolom.role !== undefined && kolom.role !== "super_admin" && kolom.role !== "admin"));

    if (kehilanganAksesPenuh && daftarAdminPenuh.length <= 1) {
      throw new Error(LAST_SUPER_ADMIN_ERR);
    }

    const set: string[] = [];
    const nilai: unknown[] = [];
    if (kolom.is_active !== undefined) {
      set.push("is_active = ?");
      nilai.push(kolom.is_active ? 1 : 0);
    }
    if (kolom.role !== undefined) {
      set.push("role = ?");
      nilai.push(kolom.role);
    }
    await conn.execute(`UPDATE admin_users SET ${set.join(", ")} WHERE id = ?`, [...nilai, id]);
  });
}

export type MediaParsed = z.output<typeof mediaFormSchema>;
export type NewsParsed = z.output<typeof newsFormSchema>;
export type AnnouncementParsed = z.output<typeof announcementFormSchema>;
