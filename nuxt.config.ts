// File: nuxt.config.ts

import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

import tailwindcss from "@tailwindcss/vite";

// Muat .env.local secara otomatis (kompatibel dengan konvensi sebelumnya)
// tanpa menimpa variabel yang sudah ditetapkan di environment proses atau .env.
const envLocalPath = path.resolve(process.cwd(), ".env.local");
if (existsSync(envLocalPath) && typeof process.loadEnvFile === "function") {
  process.loadEnvFile(envLocalPath);
}

const require = createRequire(import.meta.url);
const nitroServerEntry = require.resolve("@nuxt/nitro-server");
const nitroRequire = createRequire(nitroServerEntry);
const nitroH3Dir = path.dirname(nitroRequire.resolve("h3/package.json"));
const nitroH3Entry = path.join(nitroH3Dir, "dist/index.mjs").replace(/\\/g, "/");
const nuxtErrorHandler = path
  .join(path.dirname(nitroServerEntry), "runtime/handlers/error")
  .replace(/\\/g, "/");

const defaultSiteUrl = (
  process.env.NUXT_PUBLIC_SITE_URL?.trim() ||
  process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
  process.env.SITE_URL?.trim() ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : "") ||
  (process.env.NODE_ENV === "production"
    ? "https://rohkrissmkpluspnb.biz.id"
    : "http://localhost:3000")
).replace(/\/+$/, "");

export default defineNuxtConfig({
  compatibilityDate: "2025-07-15",
  app: {
    head: {
      htmlAttrs: {
        lang: "id",
      },
      meta: [
        {
          key: "viewport",
          name: "viewport",
          content: "width=device-width, initial-scale=1, viewport-fit=cover",
        },
        {
          key: "theme-color",
          name: "theme-color",
          content: "#f3f3f1",
        },
      ],
      link: [
        { rel: "icon", type: "image/png", sizes: "32x32", href: "/icon.png?v=2" },
        { rel: "icon", sizes: "any", href: "/favicon.ico?v=2" },
        { rel: "shortcut icon", href: "/favicon.ico?v=2" },
        { rel: "apple-touch-icon", sizes: "180x180", href: "/apple-icon.png?v=2" },
      ],
    },
    pageTransition: {
      name: "rohkris-page",
      mode: "out-in",
    },
  },
  runtimeConfig: {
    public: {
      siteUrl: defaultSiteUrl,
    },
  },
  css: ["~/assets/css/main.css"],
  modules: ["@nuxt/fonts", "@nuxt/eslint"],
  fonts: {
    families: [
      {
        name: "Poppins",
        provider: "google",
        weights: [300, 400, 500, 600, 700],
      },
    ],
  },
  vite: {
    plugins: [tailwindcss()],
  },
  nitro: {
    preset: "node-server",
    errorHandler: [nuxtErrorHandler, "~~/server/error"],
    alias: {
      h3: nitroH3Entry,
    },
    externals: {
      external: ["mysql2", "nodemailer"],
      inline: ["opentype.js", nitroH3Entry],
    },
    typescript: {
      tsConfig: {
        include: ["../types/**/*.d.ts"],
        compilerOptions: {
          paths: {
            h3: [nitroH3Dir],
          },
        },
      },
    },
    routeRules: {
      "/": {
        headers: {
          "cache-control": "no-cache",
        },
      },
      "/berita": {
        headers: {
          "cache-control": "no-cache",
        },
      },
      "/jadwal": {
        headers: {
          "cache-control": "no-cache",
        },
      },
      "/dokumentasi": {
        headers: {
          "cache-control": "no-cache",
        },
      },
      "/kontak": {
        headers: {
          "cache-control": "no-cache",
        },
      },
      "/tentang": {
        headers: {
          "cache-control": "no-cache",
        },
      },
      "/privasi": {
        headers: {
          "cache-control": "no-cache",
        },
      },
      "/sitemap.xml": {
        headers: {
          "cache-control": "no-cache",
        },
      },
      "/admin": {
        headers: {
          "cache-control": "private, no-store, max-age=0",
        },
      },
      "/admin/**": {
        headers: {
          "cache-control": "private, no-store, max-age=0",
        },
      },
      "/api/admin/**": {
        headers: {
          "cache-control": "private, no-store, max-age=0",
        },
      },
      "/api/auth/**": {
        headers: {
          "cache-control": "private, no-store, max-age=0",
        },
      },
    },
  },
  typescript: {
    strict: true,
    tsConfig: {
      include: ["../types/**/*.d.ts"],
      compilerOptions: {
        noUncheckedIndexedAccess: true,
      },
    },
  },
});
