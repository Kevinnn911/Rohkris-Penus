// File: server/api/public/bootstrap.get.ts

import { defineEventHandler } from "h3";

import { getSiteSettings } from "~~/server/utils/data/public";
import { isDatabaseConfigured } from "~~/server/utils/env";
import { renderMarkdown } from "~~/server/utils/markdown";

export default defineEventHandler(async () => {
  const configured = isDatabaseConfigured();
  const settings = await getSiteSettings();
  const aboutBodyHtml = await renderMarkdown(settings.about_body);
  return { configured, settings, aboutBodyHtml };
});
