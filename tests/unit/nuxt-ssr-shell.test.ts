// File: tests/unit/nuxt-ssr-shell.test.ts

import { describe, expect, it } from "vitest";

import { EVENT_CATEGORIES } from "#shared/types/db";
import { resolveAdminRouteDecision } from "#shared/utils/admin-route-guard";
import { buttonClasses } from "#shared/utils/button-classes";
import { KATEGORI_INFO, TAG_TONE_CLASSES, getCategoryInfo } from "#shared/utils/kategori";

describe("resolveAdminRouteDecision pure route-guard helper", () => {
  describe("protected admin routes (isLoginPage = false/omitted)", () => {
    it("returns not_found when neither adminRole nor hasGate is present", () => {
      expect(
        resolveAdminRouteDecision({
          hasGate: false,
          adminRole: null,
        }),
      ).toBe("not_found");

      expect(
        resolveAdminRouteDecision({
          hasGate: false,
          adminRole: null,
          requireSuperAdmin: true,
          isLoginPage: false,
          hasValidKeyParam: true,
        }),
      ).toBe("not_found");
    });

    it("returns redirect_login when gate is open but adminRole is null", () => {
      expect(
        resolveAdminRouteDecision({
          hasGate: true,
          adminRole: null,
        }),
      ).toBe("redirect_login");

      expect(
        resolveAdminRouteDecision({
          hasGate: true,
          adminRole: null,
          requireSuperAdmin: true,
          isLoginPage: false,
        }),
      ).toBe("redirect_login");
    });

    it("returns redirect_forbidden when requireSuperAdmin is true and role is not super_admin", () => {
      expect(
        resolveAdminRouteDecision({
          hasGate: true,
          adminRole: "admin",
          requireSuperAdmin: true,
        }),
      ).toBe("redirect_forbidden");

      expect(
        resolveAdminRouteDecision({
          hasGate: false,
          adminRole: "editor",
          requireSuperAdmin: true,
        }),
      ).toBe("redirect_forbidden");
    });

    it("returns allow for authenticated admin matching route role requirements", () => {
      expect(
        resolveAdminRouteDecision({
          hasGate: true,
          adminRole: "editor",
        }),
      ).toBe("allow");

      expect(
        resolveAdminRouteDecision({
          hasGate: false,
          adminRole: "admin",
          requireSuperAdmin: false,
        }),
      ).toBe("allow");

      expect(
        resolveAdminRouteDecision({
          hasGate: true,
          adminRole: "super_admin",
          requireSuperAdmin: true,
        }),
      ).toBe("allow");
    });
  });

  describe("admin login page (isLoginPage = true)", () => {
    it("returns redirect_admin whenever adminRole is non-null", () => {
      expect(
        resolveAdminRouteDecision({
          hasGate: false,
          adminRole: "editor",
          isLoginPage: true,
        }),
      ).toBe("redirect_admin");

      expect(
        resolveAdminRouteDecision({
          hasGate: true,
          adminRole: "admin",
          isLoginPage: true,
        }),
      ).toBe("redirect_admin");

      expect(
        resolveAdminRouteDecision({
          hasGate: true,
          adminRole: "super_admin",
          requireSuperAdmin: true,
          isLoginPage: true,
        }),
      ).toBe("redirect_admin");
    });

    it("returns allow when unauthenticated but hasGate or hasValidKeyParam is true", () => {
      expect(
        resolveAdminRouteDecision({
          hasGate: true,
          adminRole: null,
          isLoginPage: true,
          hasValidKeyParam: false,
        }),
      ).toBe("allow");

      expect(
        resolveAdminRouteDecision({
          hasGate: false,
          adminRole: null,
          isLoginPage: true,
          hasValidKeyParam: true,
        }),
      ).toBe("allow");
    });

    it("returns not_found when unauthenticated and neither hasGate nor hasValidKeyParam is true", () => {
      expect(
        resolveAdminRouteDecision({
          hasGate: false,
          adminRole: null,
          isLoginPage: true,
          hasValidKeyParam: false,
        }),
      ).toBe("not_found");

      expect(
        resolveAdminRouteDecision({
          hasGate: false,
          adminRole: null,
          isLoginPage: true,
        }),
      ).toBe("not_found");
    });
  });
});

describe("buttonClasses and category helpers", () => {
  it("buttonClasses generates expected variant, size, and custom classes", () => {
    expect(buttonClasses()).toContain("bg-navy-950");
    expect(buttonClasses()).toContain("min-h-11");
    expect(buttonClasses("gold", "lg", "w-full")).toContain("bg-gold-300");
    expect(buttonClasses("gold", "lg", "w-full")).toContain("min-h-12");
    expect(buttonClasses("gold", "lg", "w-full")).toContain("w-full");
    expect(buttonClasses("glass", "sm")).toContain("bg-white/10");
  });

  it("getCategoryInfo resolves every EventCategory and falls back to Lainnya", () => {
    for (const category of EVENT_CATEGORIES) {
      expect(KATEGORI_INFO[category]).toBeDefined();
      expect(getCategoryInfo(category)).toEqual(KATEGORI_INFO[category]);
    }
    expect(getCategoryInfo("Tidak Dikenal")).toEqual(KATEGORI_INFO.Lainnya);
    expect(Object.keys(TAG_TONE_CLASSES)).toEqual(["kuning", "merah", "hijau", "biru"]);
  });
});
