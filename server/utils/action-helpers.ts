// File: server/utils/action-helpers.ts

import type { AdminContext } from "~~/server/utils/auth/guard";

/** Bentuk hasil seragam untuk seluruh endpoint mutasi admin. */
export type ActionResult =
  | { ok: true; message: string; id?: string }
  | { ok: false; message: string; fieldErrors?: Record<string, string[]> };

export function gagal(message: string, fieldErrors?: Record<string, string[]>): ActionResult {
  return fieldErrors ? { ok: false, message, fieldErrors } : { ok: false, message };
}

export function sukses(message: string, id?: string): ActionResult {
  return id !== undefined ? { ok: true, message, id } : { ok: true, message };
}

/**
 * Menerjemahkan error MySQL menjadi pesan Bahasa Indonesia yang ramah.
 * Detail teknis hanya dicatat di log server, tidak pernah dikirim ke klien.
 */
export function pesanErrorDatabase(error: unknown): string {
  const e = (error ?? {}) as { code?: string; errno?: number; message?: string };
  console.error("Error database:", e.code ?? "", e.message ?? "");
  switch (e.code) {
    case "ER_DUP_ENTRY":
      return "Slug sudah dipakai konten lain. Gunakan slug yang berbeda.";
    case "ER_NO_REFERENCED_ROW_2":
    case "ER_NO_REFERENCED_ROW":
      return "Data terkait tidak ditemukan. Periksa kembali pilihan kegiatan.";
    case "ER_CHECK_CONSTRAINT_VIOLATED":
      return "Data tidak memenuhi aturan validasi database. Periksa kembali isian Anda.";
    case "ER_DATA_TOO_LONG":
      return "Ada isian yang terlalu panjang. Persingkat lalu coba lagi.";
    case "ER_TABLEACCESS_DENIED_ERROR":
    case "ER_DBACCESS_DENIED_ERROR":
      return "Akun database tidak memiliki izin untuk tindakan ini.";
    case "ECONNREFUSED":
    case "PROTOCOL_CONNECTION_LOST":
    case "ER_ACCESS_DENIED_ERROR":
      return "Database tidak dapat dihubungi. Coba lagi beberapa saat lagi.";
    default:
      return "Perubahan gagal disimpan. Silakan coba lagi.";
  }
}

/** Metadata penulis untuk jejak perubahan. */
export function jejakPerubahan(context: AdminContext, baru: boolean) {
  return baru
    ? { created_by: context.admin.id, updated_by: context.admin.id }
    : { updated_by: context.admin.id };
}
