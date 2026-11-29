// File: server/api/public/forms/edit/[token].post.ts

import { defineEventHandler, getRouterParam } from "h3";

import { assertSameOrigin } from "~~/server/utils/auth/csrf";
import { updatePublicFormResponse } from "~~/server/utils/forms/public-submit";
import { parseRequestToFormData } from "~~/server/utils/http";

const PUBLIC_FORM_MAX_BYTES = 6 * 1024 * 1024;

export default defineEventHandler(async (event) => {
  assertSameOrigin(event);

  const token = getRouterParam(event, "token") ?? "";
  const formData = await parseRequestToFormData(event, PUBLIC_FORM_MAX_BYTES);

  return updatePublicFormResponse(event, token, formData);
});
