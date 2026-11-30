// File: tests/unit/nuxt-ssr-shell.test.ts

import { readFileSync } from "node:fs";
import path from "node:path";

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

describe("KategoriFleksibel SSR zero-shift centering", () => {
  it("centers track with CSS container queries instead of hardcoded JS containerWidth", () => {
    const rootDir = path.resolve(process.cwd());
    const componentSource = readFileSync(
      path.join(rootDir, "app/components/site/KategoriFleksibel.vue"),
      "utf8",
    );
    const cssSource = readFileSync(path.join(rootDir, "app/assets/css/main.css"), "utf8");

    expect(componentSource).not.toContain("containerWidth");
    expect(componentSource).not.toContain("ResizeObserver");
    expect(componentSource).toContain("kategori-carousel-viewport");
    expect(componentSource).toContain("kategori-carousel-track");
    expect(componentSource).toContain("50cqi");
    expect(componentSource).toContain("var(--carousel-card-w)");
    expect(componentSource).toContain("var(--carousel-gap)");

    expect(cssSource).toContain(".kategori-carousel-viewport");
    expect(cssSource).toContain("container-type: inline-size");
    expect(cssSource).toContain(".kategori-carousel-track");
    expect(cssSource).toContain("@container (min-width: 640px)");
  });
});

describe("FilterKegiatanBar & sitewide kinetic motion system", () => {
  it("replaces static pill rows with single-trigger FilterKegiatanBar using 2D flying indicators and zero horizontal scroll", () => {
    const rootDir = path.resolve(process.cwd());
    const filterBarSource = readFileSync(
      path.join(rootDir, "app/components/site/FilterKegiatanBar.vue"),
      "utf8",
    );
    const kegiatanPageSource = readFileSync(
      path.join(rootDir, "app/pages/kegiatan/index.vue"),
      "utf8",
    );
    const navbarSource = readFileSync(
      path.join(rootDir, "app/components/site/Navbar.vue"),
      "utf8",
    );
    const cssSource = readFileSync(path.join(rootDir, "app/assets/css/main.css"), "utf8");
    const nuxtConfigSource = readFileSync(path.join(rootDir, "nuxt.config.ts"), "utf8");

    expect(kegiatanPageSource).toContain("SiteFilterKegiatanBar");
    expect(kegiatanPageSource).not.toContain("overflow-x-auto");
    expect(filterBarSource).not.toContain("overflow-x-auto");
    expect(filterBarSource).toContain("useSlidingIndicator");
    expect(filterBarSource).toContain("kinetic-drawer");
    expect(filterBarSource).toContain("kinetic-flying-pill");
    expect(filterBarSource).toContain("kinetic-ghost-pill");
    expect(filterBarSource).toContain('type="search"');
    expect(filterBarSource).toContain("flex-nowrap");

    expect(navbarSource).toContain("useSlidingIndicator");
    expect(navbarSource).toContain("kinetic-flying-pill");
    expect(navbarSource).toContain("kinetic-drawer");

    expect(cssSource).toContain(".kinetic-drawer");
    expect(cssSource).toContain(".kinetic-flying-pill");
    expect(cssSource).toContain(".rohkris-page-enter-active");
    expect(nuxtConfigSource).toContain('name: "rohkris-page"');
  });
});
