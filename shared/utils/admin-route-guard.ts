// File: shared/utils/admin-route-guard.ts

import type { AdminRole, AdminUser } from "#shared/types/db";

export type AdminRouteDecision =
  | "allow"
  | "not_found"
  | "redirect_login"
  | "redirect_admin"
  | "redirect_forbidden";

export type AdminAuthState = {
  configured: boolean;
  hasGate: boolean;
  hasValidKeyParam?: boolean;
  admin: AdminUser | null;
  email: string | null;
};

/**
 * Penentu keputusan akses rute admin secara murni agar konsisten di middleware
 * dan mudah diuji tanpa dependensi Nuxt runtime.
 */
export function resolveAdminRouteDecision(input: {
  hasGate: boolean;
  adminRole: AdminRole | null;
  requireSuperAdmin?: boolean;
  isLoginPage?: boolean;
  hasValidKeyParam?: boolean;
}): AdminRouteDecision {
  if (input.isLoginPage) {
    if (input.adminRole !== null) {
      return "redirect_admin";
    }
    if (input.hasGate || input.hasValidKeyParam) {
      return "allow";
    }
    return "not_found";
  }

  if (!input.adminRole && !input.hasGate) {
    return "not_found";
  }

  if (!input.adminRole && input.hasGate) {
    return "redirect_login";
  }

  if (
    input.requireSuperAdmin &&
    input.adminRole !== "super_admin" &&
    input.adminRole !== "admin"
  ) {
    return "redirect_forbidden";
  }

  return "allow";
}
