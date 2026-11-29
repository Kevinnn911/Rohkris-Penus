// File: server/routes/robots.txt.get.ts

import { defineEventHandler, setResponseHeader, setResponseStatus } from "h3";

import { getSiteUrl } from "~~/server/utils/env";

export default defineEventHandler((event) => {
  const base = getSiteUrl();
  const body = [
    "User-Agent: *",
    "Allow: /",
    "Disallow: /admin",
    "Disallow: /admin/",
    "Disallow: /kegiatan/*/daftar/ubah/",
    "",
    `Sitemap: ${base}/sitemap.xml`,
    "",
  ].join("\n");

  setResponseStatus(event, 200);
  setResponseHeader(event, "Content-Type", "text/plain; charset=utf-8");
  return body;
});
