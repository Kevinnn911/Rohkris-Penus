// File: app/middleware/admin-auth.ts
import {
  resolveAdminRouteDecision,
  type AdminAuthState,
} from "#shared/utils/admin-route-guard";

export default defineNuxtRouteMiddleware(async (to) => {
  const authState = useState<AdminAuthState | null>("admin-auth-state", () => null);
  const headers = import.meta.server ? useRequestHeaders(["cookie"]) : undefined;

  let me: AdminAuthState;
  try {
    me = await $fetch<AdminAuthState>("/api/auth/me", { headers });
  } catch {
    me = {
      configured: false,
      hasGate: false,
      admin: null,
      email: null,
    };
  }

  authState.value = me;

  const decision = resolveAdminRouteDecision({
    hasGate: me.hasGate,
    adminRole: me.admin?.role ?? null,
    requireSuperAdmin: Boolean(to.meta.requireSuperAdmin),
    isLoginPage: false,
  });

  if (decision === "not_found") {
    return abortNavigation(
      createError({
        status: 404,
        statusText: "Not Found",
        fatal: true,
      }),
    );
  }

  if (decision === "redirect_login") {
    return navigateTo("/admin/login?error=unauthorized");
  }

  if (decision === "redirect_forbidden") {
    return navigateTo("/admin?error=forbidden");
  }
});
