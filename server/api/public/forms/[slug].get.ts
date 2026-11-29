// File: server/api/public/forms/[slug].get.ts

import { createError, defineEventHandler, getRouterParam, setResponseHeader } from "h3";

import { getRegistrationLabel, getRegistrationState } from "#shared/utils/status";
import {
  buatTokenFormulir,
  getFormByEventId,
  readDefinition,
  summaryFromRow,
  toPublicFormSettings,
} from "~~/server/utils/data/forms";
import { getEventBySlug } from "~~/server/utils/data/public";

export default defineEventHandler(async (event) => {
  setResponseHeader(event, "Cache-Control", "private, no-store, max-age=0");

  const rawSlug = getRouterParam(event, "slug") ?? "";
  let slug = rawSlug;
  try {
    slug = rawSlug ? decodeURIComponent(rawSlug) : "";
  } catch {
    throw createError({ statusCode: 404, statusMessage: "Kegiatan tidak ditemukan" });
  }

  const eventRow = await getEventBySlug(slug);
  if (!eventRow) {
    throw createError({ statusCode: 404, statusMessage: "Kegiatan tidak ditemukan" });
  }

  if (eventRow.registration_mode !== "internal") {
    return {
      event: eventRow,
      isInternal: false,
      open: false,
      registrationState: getRegistrationState(eventRow),
      registrationLabel: getRegistrationLabel(getRegistrationState(eventRow)),
      form: null,
      settings: null,
      definition: null,
      intro: null,
      token: null,
    };
  }

  const form = await getFormByEventId(eventRow.id);
  const definition = form ? readDefinition(form.definition) : null;
  const registrationState = getRegistrationState({
    ...eventRow,
    form: form ? summaryFromRow(form) : null,
  });
  const token = form ? buatTokenFormulir(form) : null;
  const open = registrationState === "daftar_terbuka" && Boolean(form) && Boolean(definition) && Boolean(token);

  return {
    event: eventRow,
    isInternal: true,
    open,
    registrationState,
    registrationLabel: getRegistrationLabel(registrationState),
    form: form
      ? {
          id: form.id,
          version: form.version,
          quota: form.quota,
          responseCount: Number(form.response_count ?? 0),
          collectEmail: Boolean(form.collect_email),
          consentText: form.consent_text,
          collectiveEnabled: Boolean(form.collective_enabled),
          collectiveTicketMode: form.collective_ticket_mode ?? "group_single",
          collectiveMaxParticipants: form.collective_max_participants ?? 20,
        }
      : null,
    settings: open && form ? toPublicFormSettings(form, eventRow.ticket_design) : null,
    definition: open ? definition : null,
    intro: definition?.intro ?? null,
    token: open ? token : null,
  };
});
