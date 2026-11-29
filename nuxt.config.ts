// File: nuxt.config.ts

import tailwindcss from "@tailwindcss/vite";

export default defineNuxtConfig({
  compatibilityDate: "2025-07-15",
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
    externals: {
      external: ["mysql2", "nodemailer"],
    },
    typescript: {
      tsConfig: {
        include: ["../types/**/*.d.ts"],
      },
    },
    routeRules: {
      "/": { swr: 300 },
      "/berita": { swr: 300 },
      "/jadwal": { swr: 300 },
      "/dokumentasi": { swr: 300 },
      "/kontak": { swr: 600 },
      "/tentang": { swr: 600 },
      "/privasi": { swr: 3600 },
      "/sitemap.xml": { swr: 3600 },
      "/admin/**": {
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
