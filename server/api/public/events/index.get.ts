// File: server/api/public/events/index.get.ts

import { defineEventHandler, getQuery } from "h3";

import { getRegistrationState, isPastEvent } from "#shared/utils/status";
import { getAllPublishedEvents } from "~~/server/utils/data/public";
import { isDatabaseConfigured } from "~~/server/utils/env";

export default defineEventHandler(async (event) => {
  const queryParams = getQuery(event);
  const kategoriAktif =
    typeof queryParams.kategori === "string" && queryParams.kategori.trim()
      ? queryParams.kategori.trim()
      : "semua";
  const statusAktif =
    typeof queryParams.status === "string" && queryParams.status.trim()
      ? queryParams.status.trim()
      : "semua";

  const { data: semuaEvent, failed } = await getAllPublishedEvents();
  const now = new Date();

  const events = semuaEvent.filter((item) => {
    if (kategoriAktif !== "semua" && item.category !== kategoriAktif) return false;

    switch (statusAktif) {
      case "mendatang":
        return !isPastEvent(item, now) && item.status !== "cancelled";
      case "pendaftaran":
        return getRegistrationState(item, now) === "daftar_terbuka";
      case "arsip":
        return isPastEvent(item, now);
      default:
        return true;
    }
  });

  return {
    configured: isDatabaseConfigured(),
    failed,
    nowIso: now.toISOString(),
    events,
    totalPublished: semuaEvent.length,
    kategori: kategoriAktif,
    status: statusAktif,
  };
});
