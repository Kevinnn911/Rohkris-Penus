// File: server/plugins/security-headers.ts

import { removeResponseHeader } from "h3";
import { defineNitroPlugin } from "nitropack/runtime";

/**
 * Menghapus header `X-Powered-By: Nuxt` yang disisipkan renderer SSR setelah
 * middleware berjalan, serta menjaga header tersebut tetap bersih pada setiap respons.
 */
export default defineNitroPlugin((nitroApp) => {
  nitroApp.hooks.hook("render:response", (response) => {
    if (response.headers) {
      delete response.headers["x-powered-by"];
      delete response.headers["X-Powered-By"];
    }
  });

  nitroApp.hooks.hook("beforeResponse", (event) => {
    removeResponseHeader(event, "x-powered-by");
  });
});
