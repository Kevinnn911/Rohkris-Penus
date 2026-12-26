// File: server/utils/auth/guard.ts

import { createError, type H3Event } from "h3";

import type { AdminRole, AdminUser } from "#shared/types/db";
import { getSessionAdminId } from "~~/server/utils/auth/session";
import { queryOne } from "~~/server/utils/db";
import { isDatabaseConfigured } from "~~/server/utils/env";

/**
 * SATU-SATUNYA tempat keputusan otorisasi admin diambil untuk API dan route server.
 *
 * - Sesi diverifikasi di SERVER terhadap tabel admin_sessions.
 * - Admin pemilik sesi harus berstatus AKTIF (is_active = 1) di admin_users.
 * - Setiap endpoint mutasi/pembacaan admin wajib memanggil requireAdminForApi /
 *   requireRolesForApi / requireSuperAdminForApi / getAdminContext secara eksplisit.
 */

export interface AdminContext {
  email: string;
  admin: AdminUser;
}

/** Hasil pemeriksaan tanpa throw - untuk middleware dan endpoint yang menangani sendiri. */
export async function getAdminContext(event: H3Event): Promise<AdminContext | null> {
  if (!isDatabaseConfigured()) return null;

  try {
    const adminId = await getSessionAdminId(event);
    if (!adminId) return null;

    const admin = await queryOne<AdminUser>(
      `SELECT id, email, role, display_name, is_active, last_login_at, created_at, updated_at
         FROM admin_users WHERE id = ? AND is_active = 1`,
      [adminId],
    );
    if (!admin) return null;

    return { email: admin.email, admin };
  } catch (error) {
    console.error("Gagal memverifikasi sesi admin:", (error as Error).message);
    return null;
  }
}

/** Wajib admin aktif untuk endpoint API. Melempar 401 bila sesi tidak valid. */
export async function requireAdminForApi(event: H3Event): Promise<AdminContext> {
  const context = await getAdminContext(event);
  if (!context) {
    throw createError({
      statusCode: 401,
      statusMessage: "Sesi berakhir",
    });
  }
  return context;
}

/** Wajib admin dengan salah satu role yang diizinkan. Melempar 403 bila tidak berwenang. */
export async function requireRolesForApi(
  event: H3Event,
  ...roles: AdminRole[]
): Promise<AdminContext> {
  const context = await requireAdminForApi(event);
  if (!hasRole(context, ...roles)) {
    throw createError({
      statusCode: 403,
      statusMessage: "Akses ditolak",
    });
  }
  return context;
}

/** Wajib akses penuh (Admin atau Super Admin) untuk pengelolaan daftar admin dan role. */
export async function requireSuperAdminForApi(event: H3Event): Promise<AdminContext> {
  return requireRolesForApi(event, "super_admin", "admin");
}

/** Benar bila role termasuk yang diizinkan. */
export function hasRole(context: AdminContext, ...roles: AdminRole[]): boolean {
  return roles.includes(context.admin.role);
}
