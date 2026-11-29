// File: server/api/auth/logout.post.ts

import { defineEventHandler } from "h3";

import { assertSameOrigin } from "~~/server/utils/auth/csrf";
import { clearAdminGateCookie } from "~~/server/utils/auth/gate";
import { destroySession } from "~~/server/utils/auth/session";

export default defineEventHandler(async (event) => {
  assertSameOrigin(event);
  await destroySession(event);
  clearAdminGateCookie(event);
  return { ok: true };
});
