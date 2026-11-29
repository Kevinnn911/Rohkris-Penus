// File: server/api/public/forms/[eventId]/submit.post.ts

import { defineEventHandler, getRouterParam } from "h3";

import { assertSameOrigin } from "~~/server/utils/auth/csrf";
import { submitPublicForm } from "~~/server/utils/forms/public-submit";
import { parseRequestToFormData } from "~~/server/utils/http";

const PUBLIC_FORM_MAX_BYTES = 6 * 1024 * 1024;

export default defineEventHandler(async (event) => {
  assertSameOrigin(event);

  const eventId = getRouterParam(event, "eventId") ?? "";
  const formData = await parseRequestToFormData(event, PUBLIC_FORM_MAX_BYTES);

  return submitPublicForm(event, eventId, formData);
});
