// File: server/routes/admin/kegiatan/[id]/respons/berkas/[fileId].get.ts

import {
  defineEventHandler,
  getRouterParam,
  setResponseHeader,
  setResponseHeaders,
  setResponseStatus,
  type H3Event,
} from "h3";

import { getAdminContext, hasRole } from "~~/server/utils/auth/guard";
import { getResponseFileForEvent } from "~~/server/utils/data/forms";
import { bacaBerkasFormulir } from "~~/server/utils/forms/storage";

/**
 * Unduh berkas unggahan peserta - HANYA untuk admin yang masuk.
 * Berkas disimpan privat (FORM_UPLOAD_DIR) dan tidak pernah disajikan lewat
 * /uploads publik. Selalu sebagai lampiran + CSP sandbox agar berkas
 * (mis. PDF/HTML palsu) tidak bisa menjalankan skrip di origin situs.
 */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

function sendNotFound(event: H3Event): string {
  setResponseStatus(event, 404);
  setResponseHeader(event, "Content-Type", "text/plain; charset=utf-8");
  return "Tidak ditemukan";
}

/** Content-Disposition yang aman untuk nama berkas apa pun (RFC 6266 / 5987). */
function disposisi(nama: string): string {
  const ascii = nama.replace(/[^\x20-\x7e]/g, "_").replace(/["\\]/g, "_");
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(nama)}`;
}

export default defineEventHandler(async (event) => {
  const ctx = await getAdminContext(event);
  if (!ctx || !hasRole(ctx, "super_admin", "admin")) return sendNotFound(event);

  const id = getRouterParam(event, "id") ?? "";
  const fileId = getRouterParam(event, "fileId") ?? "";
  if (!UUID.test(id) || !UUID.test(fileId)) return sendNotFound(event);

  const berkas = await getResponseFileForEvent(id, fileId).catch(() => null);
  if (!berkas) return sendNotFound(event);

  try {
    const isi = await bacaBerkasFormulir(berkas.storage_key);
    setResponseStatus(event, 200);
    setResponseHeaders(event, {
      "Content-Type": berkas.mime,
      "Content-Length": String(isi.length),
      "Content-Disposition": disposisi(berkas.original_name),
      "Cache-Control": "private, no-store, max-age=0",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
    });
    return new Uint8Array(isi);
  } catch (error) {
    console.error("Gagal membaca berkas formulir:", (error as Error).message);
    return sendNotFound(event);
  }
});
