// File: vitest.config.ts

import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

import { defineConfig } from "vitest/config";

const require = createRequire(import.meta.url);
const nitroServerEntry = require.resolve("@nuxt/nitro-server");
const nitroRequire = createRequire(nitroServerEntry);
const nitroH3Entry = nitroRequire.resolve("h3");

export default defineConfig({
  resolve: {
    alias: {
      h3: nitroH3Entry,
      "#shared": fileURLToPath(new URL("./shared", import.meta.url)),
      "~": fileURLToPath(new URL("./app", import.meta.url)),
      "~~": fileURLToPath(new URL("./", import.meta.url)),
      "@": fileURLToPath(new URL("./app", import.meta.url)),
    },
  },
  test: {
    environment: "node",
    include: ["tests/unit/**/*.test.ts"],
  },
});
