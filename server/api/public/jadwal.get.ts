// File: server/api/public/jadwal.get.ts

import { defineEventHandler } from "h3";

import { getUpcomingEvents } from "~~/server/utils/data/public";
import { isDatabaseConfigured } from "~~/server/utils/env";

export default defineEventHandler(async () => {
  const nowIso = new Date().toISOString();
  const { data: events, failed } = await getUpcomingEvents();
  const agenda = events.filter((item) => item.status !== "cancelled");

  return {
    configured: isDatabaseConfigured(),
    failed,
    nowIso,
    events: agenda,
  };
});
