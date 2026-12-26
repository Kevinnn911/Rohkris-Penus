// File: tests/unit/nuxt-ssr-shell.test.ts

import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { EVENT_CATEGORIES } from "#shared/types/db";
import { resolveAdminRouteDecision } from "#shared/utils/admin-route-guard";
import { buttonClasses } from "#shared/utils/button-classes";
import { KATEGORI_INFO, TAG_TONE_CLASSES, getCategoryInfo } from "#shared/utils/kategori";
import { shouldCollapseParticipantRules } from "#shared/utils/participant-rules";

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

    it("returns redirect_forbidden when requireSuperAdmin is true and role is editor, while allowing admin and super_admin", () => {
      expect(
        resolveAdminRouteDecision({
          hasGate: true,
          adminRole: "admin",
          requireSuperAdmin: true,
        }),
      ).toBe("allow");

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

function walkVueFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkVueFiles(full));
    } else if (entry.isFile() && entry.name.endsWith(".vue")) {
      results.push(full);
    }
  }
  return results;
}

function splitPascalTokens(segment: string): string[] {
  return segment
    .replace(/\.vue$/i, "")
    .split(/[^a-zA-Z0-9]+/)
    .flatMap((part) => part.match(/[A-Z]+(?=[A-Z][a-z0-9]|$)|[A-Z]?[a-z0-9]+/g) ?? [])
    .filter(Boolean)
    .map((tok) => tok.charAt(0).toUpperCase() + tok.slice(1));
}

function toNuxtComponentName(componentsRoot: string, filePath: string): string {
  const rel = path.relative(componentsRoot, filePath).replace(/\\/g, "/");
  const segments = rel.split("/");
  const fileName = segments.pop() ?? "";
  const dirTokens = segments.flatMap((seg) => splitPascalTokens(seg));
  const fileTokens = splitPascalTokens(fileName);

  // Nuxt deduplicates overlapping suffix of dirTokens with prefix of fileTokens
  // (e.g. formulir/FormulirPublik.vue -> FormulirPublik, admin/respons/ResponsIndividu.vue -> AdminResponsIndividu).
  let overlap = 0;
  const maxOverlap = Math.min(dirTokens.length, fileTokens.length);
  for (let len = maxOverlap; len >= 1; len -= 1) {
    const dirTail = dirTokens.slice(dirTokens.length - len).map((t) => t.toLowerCase());
    const fileHead = fileTokens.slice(0, len).map((t) => t.toLowerCase());
    if (dirTail.every((t, idx) => t === fileHead[idx])) {
      overlap = len;
      break;
    }
  }

  return [...dirTokens, ...fileTokens.slice(overlap)].join("");
}

describe("Nuxt component auto-import tag resolution", () => {
  it("resolves every PascalCase component tag used in app/**/*.vue against Nuxt registered components", () => {
    const rootDir = path.resolve(process.cwd());
    const appDir = path.join(rootDir, "app");
    const componentsDir = path.join(appDir, "components");

    const nuxtBuiltins = [
      "ClientOnly",
      "DevOnly",
      "ServerPlaceholder",
      "Head",
      "Title",
      "Meta",
      "Link",
      "Style",
      "Base",
      "Html",
      "Body",
      "NoScript",
      "NuxtLink",
      "NuxtPage",
      "NuxtLayout",
      "NuxtLoadingIndicator",
      "NuxtRouteAnnouncer",
      "NuxtAnnouncer",
      "NuxtErrorBoundary",
      "NuxtTime",
      "NuxtWelcome",
      "NuxtImg",
      "NuxtPicture",
      "NuxtIsland",
    ];
    const registered = new Set<string>([
      "Teleport",
      "Transition",
      "TransitionGroup",
      "KeepAlive",
      "Suspense",
      ...nuxtBuiltins,
      ...nuxtBuiltins.map((name) => `Lazy${name}`),
    ]);

    for (const file of walkVueFiles(componentsDir)) {
      const name = toNuxtComponentName(componentsDir, file);
      registered.add(name);
      registered.add(`Lazy${name}`);
    }

    const dtsPath = path.join(rootDir, ".nuxt/components.d.ts");
    if (existsSync(dtsPath)) {
      const dts = readFileSync(dtsPath, "utf8");
      const exportedNames = [...dts.matchAll(/export const ([A-Z][A-Za-z0-9]+):/g)].map(
        (m) => m[1]!,
      );
      const missingInComputed = exportedNames.filter((exp) => !registered.has(exp));
      expect(missingInComputed).toEqual([]);
    }

    const unresolved: string[] = [];
    for (const file of walkVueFiles(appDir)) {
      const source = readFileSync(file, "utf8");
      const tplMatch = source.match(/<template>([\s\S]*)<\/template>/);
      if (!tplMatch) continue;
      const tpl = tplMatch[1] ?? "";
      for (const m of tpl.matchAll(/<([A-Z][A-Za-z0-9]+)(?=[\s/>])/g)) {
        const tag = m[1]!;
        if (!registered.has(tag)) {
          const relPath = path.relative(rootDir, file).replace(/\\/g, "/");
          unresolved.push(`<${tag}> in ${relPath}`);
        }
      }
    }

    expect(unresolved).toEqual([]);
  });
});

describe("Adaptive EventCard & EventCardGrid layout for 1-2 events", () => {
  it("renders full-width horizontal card (image left, text right) for single event and balanced 2-col grid for 2 events", () => {
    const rootDir = path.resolve(process.cwd());
    const cardSource = readFileSync(path.join(rootDir, "app/components/site/EventCard.vue"), "utf8");
    const gridSource = readFileSync(
      path.join(rootDir, "app/components/site/EventCardGrid.vue"),
      "utf8",
    );
    const homeSource = readFileSync(path.join(rootDir, "app/pages/index.vue"), "utf8");

    expect(cardSource).toContain('layout?: "vertical" | "horizontal"');
    expect(cardSource).toContain("md:grid-cols-12");
    expect(gridSource).toContain('layout="horizontal"');
    expect(gridSource).toContain("props.events.length === 1");
    expect(gridSource).toContain("props.events.length === 2");
    expect(homeSource).toContain("featured.length === 1");
    expect(homeSource).toContain('layout="horizontal"');
  });
});

describe("Public registration form hides intro after submission", () => {
  it("emits submitted from FormulirPublik and hides form intro and closing date notice in daftar page", () => {
    const rootDir = path.resolve(process.cwd());
    const formCompSource = readFileSync(
      path.join(rootDir, "app/components/formulir/FormulirPublik.vue"),
      "utf8",
    );
    const daftarPageSource = readFileSync(
      path.join(rootDir, "app/pages/kegiatan/[slug]/daftar/index.vue"),
      "utf8",
    );

    expect(formCompSource).toContain("defineEmits<{ submitted: [] }>()");
    expect(formCompSource).toContain('emit("submitted")');

    expect(daftarPageSource).toContain('v-if="formData.intro && !sudahTerkirim"');
    expect(daftarPageSource).toContain('v-if="formData.event.registration_close_at && !sudahTerkirim"');
    expect(daftarPageSource).toContain('@submitted="sudahTerkirim = true"');
  });
});

describe("Minimal editorial headers and plain-text status indicators", () => {
  it("omits breadcrumbs on public PageHeader and removes white pills from header metadata", () => {
    const rootDir = path.resolve(process.cwd());
    const headerSource = readFileSync(
      path.join(rootDir, "app/components/site/PageHeader.vue"),
      "utf8",
    );
    const dokSource = readFileSync(path.join(rootDir, "app/pages/dokumentasi.vue"), "utf8");
    const beritaDetailSource = readFileSync(
      path.join(rootDir, "app/pages/berita/[slug].vue"),
      "utf8",
    );

    const dokHeaderMatch = dokSource.match(/<SitePageHeader[\s\S]*?<\/SitePageHeader>/);
    const beritaHeaderMatch = beritaDetailSource.match(
      /<SitePageHeader[\s\S]*?<\/SitePageHeader>/,
    );

    expect(headerSource).not.toContain("Breadcrumb");
    expect(headerSource).not.toContain("breadcrumb");
    expect(headerSource).not.toContain("bg-white");
    expect(headerSource).not.toContain("ring-1");
    expect(headerSource).not.toContain("rounded-full");
    expect(dokHeaderMatch?.[0]).toBeTruthy();
    expect(dokHeaderMatch?.[0]).not.toContain("rounded-full");
    expect(dokHeaderMatch?.[0]).not.toContain("bg-white");
    expect(beritaHeaderMatch?.[0]).toBeTruthy();
    expect(beritaHeaderMatch?.[0]).not.toContain("rounded-full");
    expect(beritaHeaderMatch?.[0]).not.toContain("bg-white");
  });

  it("renders UiBadge as plain ink typography without pills, status dots, star icons, or pipe dividers", () => {
    const rootDir = path.resolve(process.cwd());
    const badgeSource = readFileSync(path.join(rootDir, "app/components/ui/Badge.vue"), "utf8");
    const eventDetailSource = readFileSync(
      path.join(rootDir, "app/pages/kegiatan/[slug]/index.vue"),
      "utf8",
    );
    const eventCardSource = readFileSync(
      path.join(rootDir, "app/components/site/EventCard.vue"),
      "utf8",
    );
    const jadwalSource = readFileSync(path.join(rootDir, "app/pages/jadwal.vue"), "utf8");
    const adminGaleriSource = readFileSync(
      path.join(rootDir, "app/pages/admin/galeri/index.vue"),
      "utf8",
    );

    expect(badgeSource).not.toContain("bg-success-50");
    expect(badgeSource).not.toContain("bg-gold-100");
    expect(badgeSource).not.toContain("ring-1");
    expect(badgeSource).not.toContain("rounded-full");
    expect(badgeSource).not.toContain("size-1.5");
    expect(badgeSource).not.toContain("text-success-700");
    expect(badgeSource).not.toContain("text-gold-700");

    expect(eventDetailSource).not.toContain('name="star"');
    expect(eventDetailSource).not.toContain("w-px");
    expect(eventCardSource).not.toContain('name="star"');
    expect(eventCardSource).not.toContain("w-px");
    expect(jadwalSource).not.toContain("w-px");
    expect(adminGaleriSource).not.toContain("absolute right-3 top-3");
  });
});

describe("Collapsible participant rules on event detail page", () => {
  it("collapses only when rules exceed 6 lines or 420 characters", () => {
    expect(shouldCollapseParticipantRules(null)).toBe(false);
    expect(shouldCollapseParticipantRules("")).toBe(false);
    expect(shouldCollapseParticipantRules("   \n  ")).toBe(false);
    expect(shouldCollapseParticipantRules("1. Kelas X-XII\n2. Bawa Alkitab\n3. Pakaian sopan")).toBe(
      false,
    );
    expect(
      shouldCollapseParticipantRules(
        Array.from({ length: 6 }, (_, idx) => `${idx + 1}. Ketentuan singkat`).join("\n"),
      ),
    ).toBe(false);

    expect(
      shouldCollapseParticipantRules(
        Array.from({ length: 7 }, (_, idx) => `${idx + 1}. Ketentuan singkat`).join("\r\n"),
      ),
    ).toBe(true);
    expect(
      shouldCollapseParticipantRules(
        Array.from({ length: 35 }, (_, idx) => `${idx + 1}. Aturan peserta ke-${idx + 1}`).join(
          "\n",
        ),
      ),
    ).toBe(true);
    expect(shouldCollapseParticipantRules("a".repeat(421))).toBe(true);
  });

  it("wires conditional Lihat selengkapnya toggle and accessible attributes on event detail page", () => {
    const rootDir = path.resolve(process.cwd());
    const eventDetailSource = readFileSync(
      path.join(rootDir, "app/pages/kegiatan/[slug]/index.vue"),
      "utf8",
    );

    expect(eventDetailSource).toContain("shouldCollapseParticipantRules");
    expect(eventDetailSource).toContain('aria-controls="isi-ketentuan-peserta"');
    expect(eventDetailSource).toContain(':aria-expanded="ketentuanTerbuka"');
    expect(eventDetailSource).toContain("Lihat selengkapnya");
    expect(eventDetailSource).toContain("Tampilkan lebih ringkas");
    expect(eventDetailSource).toContain("ketentuanTerbuka.value = false");
  });
});
