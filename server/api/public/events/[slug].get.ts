// File: server/api/public/events/[slug].get.ts

import { createError, defineEventHandler, getRouterParam } from "h3";

import {
  getRegistrationCta,
  getRegistrationLabel,
  getRegistrationState,
} from "#shared/utils/status";
import { lampirkanFormulirSatu } from "~~/server/utils/data/forms";
import {
  getEventBySlug,
  getMediaForEvent,
  getRelatedEvents,
} from "~~/server/utils/data/public";
import { markdownToPlainText, renderMarkdown } from "~~/server/utils/markdown";

export default defineEventHandler(async (event) => {
  const rawSlug = getRouterParam(event, "slug") ?? "";
  let slug = rawSlug;
  try {
    slug = rawSlug ? decodeURIComponent(rawSlug) : "";
  } catch {
    throw createError({ statusCode: 404, statusMessage: "Kegiatan tidak ditemukan" });
  }

  const found = await getEventBySlug(slug);
  if (!found) {
    throw createError({ statusCode: 404, statusMessage: "Kegiatan tidak ditemukan" });
  }

  const eventWithForm = await lampirkanFormulirSatu(found);

  const [related, media, descriptionHtml] = await Promise.all([
    getRelatedEvents(eventWithForm),
    getMediaForEvent(eventWithForm.id),
    renderMarkdown(eventWithForm.description),
  ]);

  const plainDescription =
    eventWithForm.summary ??
    markdownToPlainText(eventWithForm.description) ??
    `Kegiatan ${eventWithForm.title}`;

  const now = new Date();
  const registrationState = getRegistrationState(eventWithForm, now);

  return {
    event: eventWithForm,
    nowIso: now.toISOString(),
    descriptionHtml,
    plainDescription,
    media,
    related,
    registrationState,
    registrationLabel: getRegistrationLabel(registrationState),
    registrationCta: getRegistrationCta(eventWithForm, now),
  };
});
