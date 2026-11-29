// File: server/api/public/bootstrap.get.ts

import { defineEventHandler } from "h3";

import { getSiteSettings } from "~~/server/utils/data/public";
import { isDatabaseConfigured } from "~~/server/utils/env";

export default defineEventHandler(async () => {
  const configured = isDatabaseConfigured();
  const settings = await getSiteSettings();
  return { configured, settings };
});
