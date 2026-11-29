// File: server/utils/tickets/data.ts

import type {
  EventTicketRow,
  TicketBenefitConfig,
  TicketBenefitRow,
  TicketParticipantRow,
  TicketWithBenefits,
} from "#shared/types/db";
import type { CollectiveParticipantInput, CollectiveTicketMode, StoredAnswers } from "#shared/types/forms";
import { readDefinition } from "~~/server/utils/data/forms";
import { execute, newId, nowDb, query, queryOne } from "~~/server/utils/db";
import { syncCollectiveTicketsForEventInTx, syncEventTicketBenefitsInTx } from "~~/server/utils/tickets/sync";
import {
  DEFAULT_TICKET_BENEFITS,
  MAX_ATTENDEE_NAME_LENGTH,
  MAX_BENEFIT_KEY_LENGTH,
  MAX_BENEFIT_NAME_LENGTH,
  buildPublicTicketPngUrl,
  generateTicketCode,
  parseBenefitsConfig,
  resolveAttendeeEmail,
  resolveAttendeeName,
  resolveAttendeeOrg,
  resolveAttendeePhone,
} from "~~/server/utils/tickets/ticket-code";

export {
  DEFAULT_TICKET_BENEFITS,
  buildPublicTicketPngUrl,
  parseBenefitsConfig,
  resolveAttendeeEmail,
  resolveAttendeeName,
  resolveAttendeeOrg,
  resolveAttendeePhone,
  syncCollectiveTicketsForEventInTx,
  syncEventTicketBenefitsInTx,
};

type DbTx = {
  execute: (sql: string, params?: unknown[]) => Promise<unknown>;
  query: <T>(sql: string, params?: unknown[]) => Promise<T[]>;
};

async function generateUniqueTicketCodeInTx(tx: DbTx, eventSlug: string): Promise<string> {
  let ticketCode = generateTicketCode(eventSlug);
  for (let i = 0; i < 6; i += 1) {
    const existing = await tx.query<{ id: string }>(
      "SELECT id FROM event_tickets WHERE ticket_code = ? LIMIT 1",
      [ticketCode],
    );
    if (existing.length === 0) break;
    ticketCode = generateTicketCode(eventSlug);
  }
  return ticketCode;
}

/**
 * Menerbitkan satu tiket individu di dalam transaksi MySQL pendaftaran.
 */
export async function issueTicketInTx(
  tx: DbTx,
  params: {
    responseId: string;
    eventId: string;
    eventSlug: string;
    attendeeName: string;
    attendeeEmail: string | null;
    representativeName?: string | null;
    representativePhone?: string | null;
    participantCount?: number;
    participants?: CollectiveParticipantInput[];
    benefits: TicketBenefitConfig[];
  },
): Promise<{ ticketId: string; ticketCode: string }> {
  const ticketId = newId();
  const ticketCode = await generateUniqueTicketCodeInTx(tx, params.eventSlug);

  const safeName = (params.attendeeName.trim() || "Peserta Rohkris").slice(
    0,
    MAX_ATTENDEE_NAME_LENGTH,
  );
  const participantCount = Math.max(1, Math.floor(params.participantCount ?? 1));
  const repName = params.representativeName?.trim()
    ? params.representativeName.trim().slice(0, MAX_ATTENDEE_NAME_LENGTH)
    : null;
  const repPhone = params.representativePhone?.trim()
    ? params.representativePhone.trim().slice(0, 40)
    : null;

  await tx.execute(
    `INSERT INTO event_tickets
       (id, response_id, event_id, ticket_code, attendee_name, attendee_email,
        representative_name, representative_phone, participant_count, checkin_status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'unattended')`,
    [
      ticketId,
      params.responseId,
      params.eventId,
      ticketCode,
      safeName,
      params.attendeeEmail,
      repName,
      repPhone,
      participantCount,
    ],
  );

  if (params.participants && params.participants.length > 0) {
    for (let i = 0; i < params.participants.length; i += 1) {
      const p = params.participants[i]!;
      const pName = (p.name.trim() || `Peserta ${i + 1}`).slice(0, MAX_ATTENDEE_NAME_LENGTH);
      await tx.execute(
        `INSERT INTO ticket_participants
           (id, ticket_id, sort_order, participant_name, participant_note, checkin_status)
         VALUES (?, ?, ?, ?, ?, 'unattended')`,
        [newId(), ticketId, i + 1, pName, p.note?.trim() || null],
      );
    }
  }

  const seenKeys = new Set<string>();
  for (const benefit of params.benefits) {
    const cleanKey = benefit.key.trim().toLowerCase().slice(0, MAX_BENEFIT_KEY_LENGTH);
    const cleanName = benefit.name.trim().slice(0, MAX_BENEFIT_NAME_LENGTH);
    if (!cleanKey || !cleanName || seenKeys.has(cleanKey)) continue;
    seenKeys.add(cleanKey);

    await tx.execute(
      `INSERT INTO ticket_benefits
         (id, ticket_id, benefit_key, benefit_name, total_qty, claimed_qty, status)
       VALUES (?, ?, ?, ?, ?, 0, 'unclaimed')`,
      [newId(), ticketId, cleanKey, cleanName, participantCount],
    );
  }

  return { ticketId, ticketCode };
}

/**
 * Menerbitkan tiket sesuai mode pendaftaran:
 * - Individu: 1 tiket
 * - Kolektif group_single: 1 tiket rombongan dengan daftar ticket_participants & total_qty = N
 * - Kolektif per_participant: N tiket terpisah masing-masing ber-QR unik + info perwakilan
 */
export async function issueTicketsForSubmissionInTx(
  tx: DbTx,
  params: {
    responseId: string;
    eventId: string;
    eventSlug: string;
    attendeeEmail: string | null;
    isCollective: boolean;
    collectiveTicketMode: CollectiveTicketMode;
    representativeName: string | null;
    representativePhone: string | null;
    participants: CollectiveParticipantInput[];
    benefits: TicketBenefitConfig[];
  },
): Promise<Array<{ ticketId: string; ticketCode: string; attendeeName: string }>> {
  const safeList =
    params.participants.length > 0 ? params.participants : [{ name: "Peserta Rohkris" }];

  if (!params.isCollective) {
    const attendeeName = safeList[0]!.name;
    const single = await issueTicketInTx(tx, {
      responseId: params.responseId,
      eventId: params.eventId,
      eventSlug: params.eventSlug,
      attendeeName,
      attendeeEmail: params.attendeeEmail,
      representativeName: null,
      representativePhone: params.representativePhone,
      participantCount: 1,
      benefits: params.benefits,
    });
    return [{ ...single, attendeeName }];
  }

  if (params.collectiveTicketMode === "group_single") {
    const primaryName =
      params.representativeName?.trim() || safeList[0]!.name || "Perwakilan Rohkris";
    const groupTicket = await issueTicketInTx(tx, {
      responseId: params.responseId,
      eventId: params.eventId,
      eventSlug: params.eventSlug,
      attendeeName: primaryName,
      attendeeEmail: params.attendeeEmail,
      representativeName: primaryName,
      representativePhone: params.representativePhone,
      participantCount: safeList.length,
      participants: safeList,
      benefits: params.benefits,
    });
    return [{ ...groupTicket, attendeeName: primaryName }];
  }

  // Mode per_participant: setiap anggota mendapat tiket & QR/Barcode terpisah
  const issued: Array<{ ticketId: string; ticketCode: string; attendeeName: string }> = [];
  for (const member of safeList) {
    const memberName = member.name.trim() || "Peserta Rohkris";
    const created = await issueTicketInTx(tx, {
      responseId: params.responseId,
      eventId: params.eventId,
      eventSlug: params.eventSlug,
      attendeeName: memberName,
      attendeeEmail: params.attendeeEmail,
      representativeName: params.representativeName,
      representativePhone: params.representativePhone,
      participantCount: 1,
      benefits: params.benefits,
    });
    issued.push({ ...created, attendeeName: memberName });
  }
  return issued;
}

async function loadParticipantsForTicketIds(
  ticketIds: readonly string[],
): Promise<Map<string, TicketParticipantRow[]>> {
  const map = new Map<string, TicketParticipantRow[]>();
  if (ticketIds.length === 0) return map;

  try {
    const placeholders = ticketIds.map(() => "?").join(",");
    const rows = await query<TicketParticipantRow>(
      `SELECT * FROM ticket_participants
        WHERE ticket_id IN (${placeholders})
        ORDER BY sort_order ASC, created_at ASC`,
      [...ticketIds],
    );
    for (const r of rows) {
      const list = map.get(r.ticket_id) ?? [];
      list.push(r);
      map.set(r.ticket_id, list);
    }
  } catch {
    // Jika tabel belum dimigrasi saat pembacaan awal, kembalikan kosong dengan aman
  }
  return map;
}

/**
 * Mengambil tiket lengkap beserta daftar kupon & anggota peserta berdasarkan kode tiket.
 */
export async function getTicketByCode(ticketCode: string): Promise<TicketWithBenefits | null> {
  const cleanCode = ticketCode.trim().toUpperCase();
  const ticket = await queryOne<EventTicketRow & { checked_in_by_name?: string | null }>(
    `SELECT t.*, u.display_name AS checked_in_by_name
     FROM event_tickets t
     LEFT JOIN admin_users u ON t.checked_in_by = u.id
     WHERE t.ticket_code = ?`,
    [cleanCode],
  );
  if (!ticket) return null;

  const [benefits, participantsMap] = await Promise.all([
    query<TicketBenefitRow>(
      "SELECT * FROM ticket_benefits WHERE ticket_id = ? ORDER BY created_at ASC",
      [ticket.id],
    ),
    loadParticipantsForTicketIds([ticket.id]),
  ]);

  return {
    ...ticket,
    benefits,
    participants: participantsMap.get(ticket.id) ?? [],
  };
}

/**
 * Mengambil tiket berdasarkan ID tiket.
 */
export async function getTicketById(ticketId: string): Promise<TicketWithBenefits | null> {
  const ticket = await queryOne<EventTicketRow & { checked_in_by_name?: string | null }>(
    `SELECT t.*, u.display_name AS checked_in_by_name
     FROM event_tickets t
     LEFT JOIN admin_users u ON t.checked_in_by = u.id
     WHERE t.id = ?`,
    [ticketId],
  );
  if (!ticket) return null;

  const [benefits, participantsMap] = await Promise.all([
    query<TicketBenefitRow>(
      "SELECT * FROM ticket_benefits WHERE ticket_id = ? ORDER BY created_at ASC",
      [ticket.id],
    ),
    loadParticipantsForTicketIds([ticket.id]),
  ]);

  return {
    ...ticket,
    benefits,
    participants: participantsMap.get(ticket.id) ?? [],
  };
}

/**
 * Mengambil SELURUH tiket yang terhubung dengan satu responseId (mendukung mode per_participant).
 */
export async function getTicketsByResponseId(
  responseId: string,
): Promise<TicketWithBenefits[]> {
  const tickets = await query<EventTicketRow & { checked_in_by_name?: string | null }>(
    `SELECT t.*, u.display_name AS checked_in_by_name
     FROM event_tickets t
     LEFT JOIN admin_users u ON t.checked_in_by = u.id
     WHERE t.response_id = ?
     ORDER BY t.created_at ASC, t.id ASC`,
    [responseId],
  );
  if (tickets.length === 0) return [];

  const ticketIds = tickets.map((t) => t.id);
  const placeholders = ticketIds.map(() => "?").join(",");

  const [allBenefits, participantsMap] = await Promise.all([
    query<TicketBenefitRow>(
      `SELECT * FROM ticket_benefits WHERE ticket_id IN (${placeholders}) ORDER BY created_at ASC`,
      ticketIds,
    ),
    loadParticipantsForTicketIds(ticketIds),
  ]);

  const benefitMap = new Map<string, TicketBenefitRow[]>();
  for (const b of allBenefits) {
    const arr = benefitMap.get(b.ticket_id) ?? [];
    arr.push(b);
    benefitMap.set(b.ticket_id, arr);
  }

  return tickets.map((t) => ({
    ...t,
    benefits: benefitMap.get(t.id) ?? [],
    participants: participantsMap.get(t.id) ?? [],
  }));
}

/**
 * Mengambil tiket pertama berdasarkan responseId pendaftar (kompatibilitas mundur).
 */
export async function getTicketByResponseId(
  responseId: string,
): Promise<TicketWithBenefits | null> {
  const list = await getTicketsByResponseId(responseId);
  return list[0] ?? null;
}

/**
 * Mengambil seluruh tiket untuk satu kegiatan (halaman manajemen tiket admin).
 */
export async function getEventTickets(
  eventId: string,
  options?: {
    search?: string;
    checkinStatus?: "all" | "unattended" | "attended";
  },
): Promise<TicketWithBenefits[]> {
  const params: unknown[] = [eventId];
  let where = "t.event_id = ?";

  if (options?.checkinStatus && options.checkinStatus !== "all") {
    where += " AND t.checkin_status = ?";
    params.push(options.checkinStatus);
  }

  if (options?.search && options.search.trim()) {
    const term = `%${options.search.trim()}%`;
    where += ` AND (
      t.ticket_code LIKE ?
      OR t.attendee_name LIKE ?
      OR t.attendee_email LIKE ?
      OR t.representative_name LIKE ?
      OR t.representative_phone LIKE ?
      OR EXISTS (
        SELECT 1 FROM ticket_participants tp
        WHERE tp.ticket_id = t.id AND tp.participant_name LIKE ?
      )
    )`;
    params.push(term, term, term, term, term, term);
  }

  const [tickets, formRow] = await Promise.all([
    query<
      EventTicketRow & {
        checked_in_by_name?: string | null;
        response_answers?: string | null;
      }
    >(
      `SELECT t.*, u.display_name AS checked_in_by_name, r.answers AS response_answers
       FROM event_tickets t
       LEFT JOIN admin_users u ON t.checked_in_by = u.id
       LEFT JOIN form_responses r ON t.response_id = r.id
       WHERE ${where}
       ORDER BY t.created_at DESC`,
      params,
    ),
    queryOne<{ definition: string }>(
      "SELECT definition FROM event_forms WHERE event_id = ?",
      [eventId],
    ),
  ]);

  if (tickets.length === 0) return [];

  const definition = formRow ? readDefinition(formRow.definition) : null;
  const ticketIds = tickets.map((t) => t.id);
  const placeholders = ticketIds.map(() => "?").join(",");

  const [allBenefits, participantsMap] = await Promise.all([
    query<TicketBenefitRow>(
      `SELECT * FROM ticket_benefits WHERE ticket_id IN (${placeholders}) ORDER BY created_at ASC`,
      ticketIds,
    ),
    loadParticipantsForTicketIds(ticketIds),
  ]);

  const benefitMap = new Map<string, TicketBenefitRow[]>();
  for (const b of allBenefits) {
    const list = benefitMap.get(b.ticket_id) ?? [];
    list.push(b);
    benefitMap.set(b.ticket_id, list);
  }

  return tickets.map((t) => {
    let attendeePhone: string | null = t.representative_phone ?? null;
    let attendeeOrg: string | null = null;
    if (definition && t.response_answers) {
      try {
        const parsedAnswers = JSON.parse(t.response_answers) as StoredAnswers;
        attendeePhone = attendeePhone ?? resolveAttendeePhone(parsedAnswers, definition);
        attendeeOrg = resolveAttendeeOrg(parsedAnswers, definition, t.attendee_name);
      } catch {
        // abaikan jika JSON tidak valid
      }
    }
    const { response_answers: _ignored, ...rest } = t;
    void _ignored;
    return {
      ...rest,
      attendee_phone: attendeePhone,
      attendee_org: attendeeOrg,
      benefits: benefitMap.get(t.id) ?? [],
      participants: participantsMap.get(t.id) ?? [],
    };
  });
}

/**
 * Konfirmasi kehadiran tiket secara penuh (termasuk menandai seluruh anggota rombongan hadir).
 */
export async function claimCheckin(
  ticketId: string,
  adminId: string,
): Promise<{ ok: boolean; message: string; checkinAt?: string }> {
  const ticket = await queryOne<EventTicketRow>(
    "SELECT * FROM event_tickets WHERE id = ?",
    [ticketId],
  );
  if (!ticket) return { ok: false, message: "Tiket tidak ditemukan." };

  const now = nowDb();

  // Pastikan bila ada anggota rombongan yang belum hadir, ikut ditandai hadir
  let markedMembers = 0;
  try {
    markedMembers = await execute(
      `UPDATE ticket_participants
          SET checkin_status = 'attended',
              checkin_at = COALESCE(checkin_at, ?),
              checked_in_by = COALESCE(checked_in_by, ?)
        WHERE ticket_id = ? AND checkin_status = 'unattended'`,
      [now, adminId, ticketId],
    );
  } catch {
    markedMembers = 0;
  }

  if (ticket.checkin_status === "attended" && markedMembers === 0) {
    return {
      ok: false,
      message: `Tiket sudah pernah digunakan untuk check-in pada ${ticket.checkin_at ?? "-"}.`,
    };
  }

  await execute(
    `UPDATE event_tickets
        SET checkin_status = 'attended',
            checkin_at = COALESCE(checkin_at, ?),
            checked_in_by = COALESCE(checked_in_by, ?)
      WHERE id = ?`,
    [now, adminId, ticketId],
  );

  const count = Math.max(1, Number(ticket.participant_count ?? 1));
  return {
    ok: true,
    message:
      count > 1
        ? `Kehadiran seluruh rombongan (${count} peserta) berhasil dikonfirmasi.`
        : "Kehadiran berhasil dikonfirmasi.",
    checkinAt: now,
  };
}

/**
 * Konfirmasi kehadiran 1 anggota tertentu pada tiket rombongan.
 * Bila seluruh anggota rombongan sudah hadir, status tiket induk otomatis menjadi 'attended'.
 */
export async function claimParticipantCheckin(
  ticketId: string,
  participantId: string,
  adminId: string,
): Promise<{ ok: boolean; message: string; allAttended?: boolean }> {
  const member = await queryOne<TicketParticipantRow>(
    "SELECT * FROM ticket_participants WHERE id = ? AND ticket_id = ?",
    [participantId, ticketId],
  );
  if (!member) {
    return { ok: false, message: "Data anggota peserta tidak ditemukan pada tiket ini." };
  }
  if (member.checkin_status === "attended") {
    return { ok: false, message: `${member.participant_name} sudah tercatat hadir sebelumnya.` };
  }

  const now = nowDb();
  await execute(
    "UPDATE ticket_participants SET checkin_status = 'attended', checkin_at = ?, checked_in_by = ? WHERE id = ?",
    [now, adminId, participantId],
  );

  const remaining = await query<{ id: string }>(
    "SELECT id FROM ticket_participants WHERE ticket_id = ? AND checkin_status = 'unattended' LIMIT 1",
    [ticketId],
  );

  const allAttended = remaining.length === 0;
  if (allAttended) {
    await execute(
      `UPDATE event_tickets
          SET checkin_status = 'attended',
              checkin_at = COALESCE(checkin_at, ?),
              checked_in_by = COALESCE(checked_in_by, ?)
        WHERE id = ?`,
      [now, adminId, ticketId],
    );
  }

  return {
    ok: true,
    allAttended,
    message: allAttended
      ? `${member.participant_name} hadir (seluruh anggota rombongan telah lengkap hadir).`
      : `Kehadiran ${member.participant_name} berhasil dicatat.`,
  };
}

/**
 * Konfirmasi penukaran kupon/benefit (mendukung penukaran +1 bertahap maupun sekaligus untuk rombongan).
 */
export async function claimBenefit(
  ticketId: string,
  benefitKey: string,
  adminId: string,
  qty: number | "all" = 1,
): Promise<{ ok: boolean; message: string; claimedAt?: string; claimedQty?: number; totalQty?: number }> {
  const benefit = await queryOne<TicketBenefitRow>(
    "SELECT * FROM ticket_benefits WHERE ticket_id = ? AND benefit_key = ?",
    [ticketId, benefitKey.trim().toLowerCase()],
  );
  if (!benefit) return { ok: false, message: `Kupon "${benefitKey}" tidak ditemukan pada tiket ini.` };

  const totalQty = Math.max(1, Number(benefit.total_qty ?? 1));
  const currentClaimed =
    benefit.status === "claimed" && !benefit.claimed_qty
      ? totalQty
      : Math.min(totalQty, Math.max(0, Number(benefit.claimed_qty ?? 0)));
  const remaining = totalQty - currentClaimed;

  if (remaining <= 0 || benefit.status === "claimed") {
    return {
      ok: false,
      message: `Kupon "${benefit.benefit_name}" sudah habis ditukarkan (${totalQty}/${totalQty}).`,
    };
  }

  const step = qty === "all" ? remaining : Math.min(remaining, Math.max(1, Math.floor(qty)));
  const nextClaimed = currentClaimed + step;
  const nextStatus = nextClaimed >= totalQty ? "claimed" : "unclaimed";
  const now = nowDb();

  await execute(
    `UPDATE ticket_benefits
        SET claimed_qty = ?, status = ?, claimed_at = ?, claimed_by = ?
      WHERE id = ?`,
    [nextClaimed, nextStatus, now, adminId, benefit.id],
  );

  return {
    ok: true,
    claimedAt: now,
    claimedQty: nextClaimed,
    totalQty,
    message:
      totalQty > 1
        ? `Kupon "${benefit.benefit_name}" berhasil ditukar (+${step}, terpakai ${nextClaimed}/${totalQty}).`
        : `Kupon "${benefit.benefit_name}" berhasil ditukarkan.`,
  };
}

/**
 * Konfirmasi sekaligus: Kehadiran penuh (termasuk seluruh anggota rombongan) + seluruh sisa kupon.
 */
export async function claimAll(
  ticketId: string,
  adminId: string,
): Promise<{ ok: boolean; message: string }> {
  const now = nowDb();
  await execute(
    "UPDATE event_tickets SET checkin_status = 'attended', checkin_at = COALESCE(checkin_at, ?), checked_in_by = COALESCE(checked_in_by, ?) WHERE id = ?",
    [now, adminId, ticketId],
  );
  try {
    await execute(
      `UPDATE ticket_participants
          SET checkin_status = 'attended',
              checkin_at = COALESCE(checkin_at, ?),
              checked_in_by = COALESCE(checked_in_by, ?)
        WHERE ticket_id = ? AND checkin_status = 'unattended'`,
      [now, adminId, ticketId],
    );
  } catch {
    // Abaikan bila tabel belum dimigrasi
  }
  await execute(
    `UPDATE ticket_benefits
        SET claimed_qty = COALESCE(total_qty, 1),
            status = 'claimed',
            claimed_at = COALESCE(claimed_at, ?),
            claimed_by = COALESCE(claimed_by, ?)
      WHERE ticket_id = ? AND status = 'unclaimed'`,
    [now, adminId, ticketId],
  );

  return { ok: true, message: "Kehadiran dan semua kupon berhasil dikonfirmasi sekaligus." };
}
