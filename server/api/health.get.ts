// File: server/api/health.get.ts

import { defineEventHandler, setResponseHeader, setResponseStatus } from "h3";

import { queryOne } from "~~/server/utils/db";
import { isDatabaseConfigured } from "~~/server/utils/env";

export type HealthCheckResponse = {
  ok: boolean;
  status: "ok" | "degraded" | "unconfigured";
  database: "ok" | "error" | "unconfigured";
  uptimeSeconds: number;
  timestamp: string;
};

/**
 * Endpoint pemeriksaan kesehatan ringan untuk pemantauan VPS / PM2 / Nginx / UptimeRobot.
 * Sengaja tidak mengekspos detail host, kredensial, ataupun pesan galat internal SQL.
 */
export default defineEventHandler(async (event): Promise<HealthCheckResponse> => {
  setResponseHeader(event, "Cache-Control", "no-store, max-age=0");

  const timestamp = new Date().toISOString();
  const uptimeSeconds = Math.max(0, Math.floor(process.uptime()));

  if (!isDatabaseConfigured()) {
    setResponseStatus(event, 503);
    return {
      ok: false,
      status: "unconfigured",
      database: "unconfigured",
      uptimeSeconds,
      timestamp,
    };
  }

  try {
    await queryOne<{ ok: number }>("SELECT 1 AS ok");
    setResponseStatus(event, 200);
    return {
      ok: true,
      status: "ok",
      database: "ok",
      uptimeSeconds,
      timestamp,
    };
  } catch (error) {
    console.error("Health check database gagal:", (error as Error).message);
    setResponseStatus(event, 503);
    return {
      ok: false,
      status: "degraded",
      database: "error",
      uptimeSeconds,
      timestamp,
    };
  }
});
