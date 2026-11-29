// File: app/middleware/admin-login-gate.ts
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

  const rawKey = Array.isArray(to.query.key) ? to.query.key[0] : to.query.key;
  const hasValidKeyParam = typeof rawKey === "string" && rawKey.trim().length > 0;

  const decision = resolveAdminRouteDecision({
    hasGate: me.hasGate,
    adminRole: me.admin?.role ?? null,
    isLoginPage: true,
    hasValidKeyParam,
  });

  if (decision === "redirect_admin") {
    return navigateTo("/admin");
  }

  if (decision === "not_found") {
    return abortNavigation(
      createError({
        status: 404,
        statusText: "Not Found",
        fatal: true,
      }),
    );
  }
});
