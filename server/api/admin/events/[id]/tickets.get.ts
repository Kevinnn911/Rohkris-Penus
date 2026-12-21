// File: server/api/admin/events/[id]/tickets.get.ts

import { createError, defineEventHandler, getQuery, getRouterParam } from "h3";

import { formatRentangKegiatan, formatTanggal } from "#shared/utils/date";
import { getPublicOrigin } from "~~/server/utils/auth/csrf";
import { requireAdminForApi } from "~~/server/utils/auth/guard";
import { getEventById } from "~~/server/utils/data/admin";
import { getFormByEventId } from "~~/server/utils/data/forms";
import { ensureExtendedFormTicketSchema } from "~~/server/utils/db/ensure-collective-schema";
import { getTicketSigningSecret } from "~~/server/utils/env";
import { getEventTickets } from "~~/server/utils/tickets/data";
import { buildPublicTicketUrl } from "~~/server/utils/tickets/ticket-code";

export default defineEventHandler(async (event) => {
  const auth = await requireAdminForApi(event);
  await ensureExtendedFormTicketSchema();

  const id = getRouterParam(event, "id") ?? "";
  const [eventRow, form] = await Promise.all([getEventById(id), getFormByEventId(id)]);
  if (!eventRow) {
    throw createError({ statusCode: 404, statusMessage: "Kegiatan tidak ditemukan" });
  }

  const eventDate =
    formatRentangKegiatan(eventRow.start_at, eventRow.end_at) ?? formatTanggal(eventRow.start_at);

  if (!form) {
    return {
      event: eventRow,
      eventDate,
      hasForm: false,
      redemptionMode: "flexible" as const,
      adminRole: auth.admin.role,
      tickets: [],
    };
  }

  const queryParams = getQuery(event);
  const search = typeof queryParams.search === "string" ? queryParams.search : undefined;
  const rawStatus = queryParams.checkinStatus;
  const checkinStatus =
    rawStatus === "unattended" || rawStatus === "attended" || rawStatus === "all"
      ? rawStatus
      : undefined;

  const rawTickets = await getEventTickets(id, { search, checkinStatus });
  const origin = getPublicOrigin(event);
  const canSignTicket = Boolean(getTicketSigningSecret());
  const tickets = rawTickets.map((t) => ({
    ...t,
    public_ticket_url: canSignTicket ? buildPublicTicketUrl(origin, t.ticket_code) : null,
  }));

  return {
    event: eventRow,
    eventDate,
    hasForm: true,
    redemptionMode: form.ticket_redemption_mode ?? "flexible",
    adminRole: auth.admin.role,
    tickets,
  };
});
