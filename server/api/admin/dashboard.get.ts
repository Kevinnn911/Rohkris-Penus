// File: server/api/admin/dashboard.get.ts

import { defineEventHandler } from "h3";

import { requireAdminForApi } from "~~/server/utils/auth/guard";
import { getRingkasanDashboard, getSemuaBerita, getSemuaEvent } from "~~/server/utils/data/admin";

export default defineEventHandler(async (event) => {
  const auth = await requireAdminForApi(event);

  const [summary, events, berita] = await Promise.all([
    getRingkasanDashboard(),
    getSemuaEvent(),
    getSemuaBerita(),
  ]);

  return {
    admin: auth.admin,
    summary,
    recentEvents: events.slice(0, 5),
    recentNews: berita.slice(0, 5),
  };
});
