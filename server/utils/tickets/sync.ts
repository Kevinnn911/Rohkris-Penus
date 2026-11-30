// File: server/utils/tickets/sync.ts

import { randomUUID } from "node:crypto";

import type { TicketBenefitConfig } from "#shared/types/db";
import type { CollectiveTicketMode, FormDefinition, StoredAnswers } from "#shared/types/forms";
import { resolveSubmissionParticipants } from "#shared/utils/forms/collective";
import {
  MAX_ATTENDEE_NAME_LENGTH,
  MAX_BENEFIT_KEY_LENGTH,
  MAX_BENEFIT_NAME_LENGTH,
  generateTicketCode,
} from "~~/server/utils/tickets/ticket-code";

export type TicketSyncTx = {
  execute: (sql: string, params?: unknown[]) => Promise<unknown>;
  query: <T>(sql: string, params?: unknown[]) => Promise<T[]>;
};

/**
 * Menyinkronkan daftar konfigurasi kupon terbaru ke seluruh tiket yang sudah terbit
 * pada suatu kegiatan:
 *  1. Memperbarui nama tampilan (benefit_name) untuk benefit_key yang tetap ada.
 *  2. Menambahkan baris kupon baru (status = 'unclaimed') bagi tiket lama yang belum memilikinya,
 *     mengikuti jumlah kepala peserta pada tiket (participant_count).
 *  3. Menghapus kupon yang dibuang admin HANYA jika statusnya masih 'unclaimed' dan claimed_qty = 0
 *     (kupon yang sudah ditukar tetap dipertahankan demi jejak audit presensi).
 */
export async function syncEventTicketBenefitsInTx(
  tx: TicketSyncTx,
  eventId: string,
  benefits: ReadonlyArray<TicketBenefitConfig>,
  makeId: () => string = randomUUID,
): Promise<void> {
  const tickets = await tx.query<{ id: string; participant_count?: number }>(
    "SELECT id, participant_count FROM event_tickets WHERE event_id = ?",
    [eventId],
  );
  if (tickets.length === 0) return;

  const normalized: TicketBenefitConfig[] = [];
  const seenKeys = new Set<string>();
  for (const b of benefits) {
    const cleanKey = b.key.trim().toLowerCase().slice(0, MAX_BENEFIT_KEY_LENGTH);
    const cleanName = b.name.trim().slice(0, MAX_BENEFIT_NAME_LENGTH);
    if (!cleanKey || !cleanName || seenKeys.has(cleanKey)) continue;
    seenKeys.add(cleanKey);
    normalized.push({ key: cleanKey, name: cleanName });
  }

  const ticketIds = tickets.map((t) => t.id);
  const qtyByTicketId = new Map<string, number>(
    tickets.map((t) => [t.id, Math.max(1, Number(t.participant_count ?? 1))]),
  );
  const placeholders = ticketIds.map(() => "?").join(",");

  const existingRows = await tx.query<{
    id: string;
    ticket_id: string;
    benefit_key: string;
    benefit_name: string;
    total_qty?: number;
    claimed_qty?: number;
    status: "unclaimed" | "claimed";
  }>(
    `SELECT id, ticket_id, benefit_key, benefit_name, total_qty, claimed_qty, status
       FROM ticket_benefits
      WHERE ticket_id IN (${placeholders})`,
    ticketIds,
  );

  // 1. Perbarui nama kupon & tambahkan kupon baru yang belum ada di tiap tiket
  for (const cfg of normalized) {
    const matching = existingRows.filter((r) => r.benefit_key.toLowerCase() === cfg.key);
    const needsRename = matching.some((r) => r.benefit_name !== cfg.name);
    if (needsRename) {
      await tx.execute(
        `UPDATE ticket_benefits SET benefit_name = ? WHERE benefit_key = ? AND ticket_id IN (${placeholders})`,
        [cfg.name, cfg.key, ...ticketIds],
      );
    }

    const ticketsWithKey = new Set(matching.map((r) => r.ticket_id));
    for (const ticketId of ticketIds) {
      if (!ticketsWithKey.has(ticketId)) {
        const totalQty = qtyByTicketId.get(ticketId) ?? 1;
        if (totalQty > 1) {
          await tx.execute(
            `INSERT INTO ticket_benefits (id, ticket_id, benefit_key, benefit_name, total_qty, claimed_qty, status)
             VALUES (?, ?, ?, ?, ?, 0, 'unclaimed')`,
            [makeId(), ticketId, cfg.key, cfg.name, totalQty],
          );
        } else {
          await tx.execute(
            `INSERT INTO ticket_benefits (id, ticket_id, benefit_key, benefit_name, status) VALUES (?, ?, ?, ?, 'unclaimed')`,
            [makeId(), ticketId, cfg.key, cfg.name],
          );
        }
      }
    }
  }

  // 2. Hapus kupon yang sudah tidak ada di konfigurasi (hanya jika belum pernah ditukar)
  for (const row of existingRows) {
    const claimedQty = Number(row.claimed_qty ?? 0);
    if (!seenKeys.has(row.benefit_key.toLowerCase()) && row.status === "unclaimed" && claimedQty === 0) {
      await tx.execute("DELETE FROM ticket_benefits WHERE id = ? AND status = 'unclaimed'", [
        row.id,
      ]);
    }
  }
}

/**
 * Menyinkronkan data Perwakilan + Daftar Peserta serta kuantitas kupon pada respons
 * dan tiket yang sudah telanjur masuk ketika Admin mengubah pengaturan Mode Kolektif
 * atau pemetaan pertanyaan di Pembangun Formulir.
 */
export async function syncCollectiveTicketsForEventInTx(
  tx: TicketSyncTx,
  params: {
    eventId: string;
    eventSlug: string;
    formId: string;
    definition: FormDefinition;
    ticketEnabled: boolean;
    ticketNameQuestionId: string | null;
    collectiveEnabled: boolean;
    collectiveTicketMode: CollectiveTicketMode;
    collectiveRepPhoneQuestionId: string | null;
    collectiveParticipantsQuestionId: string | null;
    benefits: ReadonlyArray<TicketBenefitConfig>;
    makeId?: () => string;
  },
): Promise<void> {
  const makeId = params.makeId ?? randomUUID;

  const responses = await tx.query<{
    id: string;
    respondent_email: string | null;
    answers: string;
    participant_count?: number;
  }>(
    "SELECT id, respondent_email, answers, participant_count FROM form_responses WHERE form_id = ? ORDER BY submitted_at ASC",
    [params.formId],
  );

  if (responses.length === 0) {
    await tx.execute("UPDATE event_forms SET response_count = 0 WHERE id = ?", [params.formId]);
    return;
  }

  const existingTickets = await tx.query<{
    id: string;
    response_id: string;
    ticket_code: string;
    attendee_name: string;
    checkin_status: "unattended" | "attended";
  }>(
    "SELECT id, response_id, ticket_code, attendee_name, checkin_status FROM event_tickets WHERE event_id = ? ORDER BY created_at ASC",
    [params.eventId],
  );

  const ticketsByResponse = new Map<
    string,
    Array<{ id: string; response_id: string; ticket_code: string; attendee_name: string; checkin_status: "unattended" | "attended" }>
  >();
  for (const t of existingTickets) {
    const arr = ticketsByResponse.get(t.response_id) ?? [];
    arr.push(t);
    ticketsByResponse.set(t.response_id, arr);
  }

  let totalHeadcount = 0;

  for (const resp of responses) {
    let parsedAnswers: StoredAnswers = {};
    try {
      const v: unknown = JSON.parse(resp.answers);
      if (typeof v === "object" && v !== null && !Array.isArray(v)) {
        parsedAnswers = v as StoredAnswers;
      }
    } catch {
      parsedAnswers = {};
    }

    const resolved = resolveSubmissionParticipants({
      answers: parsedAnswers,
      definition: params.definition,
      ticketNameQuestionId: params.ticketNameQuestionId,
      collectiveEnabled: params.collectiveEnabled,
      collectiveRepPhoneQuestionId: params.collectiveRepPhoneQuestionId,
      collectiveParticipantsQuestionId: params.collectiveParticipantsQuestionId,
    });

    const headcount = Math.max(1, resolved.participantCount);
    totalHeadcount += headcount;

    if (Number(resp.participant_count ?? 1) !== headcount) {
      await tx.execute("UPDATE form_responses SET participant_count = ? WHERE id = ?", [
        headcount,
        resp.id,
      ]);
    }

    if (!params.ticketEnabled) continue;

    const respTickets = ticketsByResponse.get(resp.id) ?? [];

    if (!resolved.isCollective) {
      // Mode Individu: 1 peserta per respons
      const singleName = (resolved.participants[0]?.name ?? "Peserta Rohkris").slice(
        0,
        MAX_ATTENDEE_NAME_LENGTH,
      );
      if (respTickets[0]) {
        await tx.execute(
          `UPDATE event_tickets
              SET attendee_name = ?, representative_name = NULL, representative_phone = ?, participant_count = 1
            WHERE id = ?`,
          [singleName, resolved.representativePhone, respTickets[0].id],
        );
        await tx.execute("DELETE FROM ticket_participants WHERE ticket_id = ?", [respTickets[0].id]);
        await tx.execute(
          `UPDATE ticket_benefits
              SET total_qty = 1,
                  claimed_qty = CASE WHEN status = 'claimed' THEN 1 ELSE LEAST(claimed_qty, 1) END
            WHERE ticket_id = ?`,
          [respTickets[0].id],
        );
        for (const extraTicket of respTickets.slice(1)) {
          await tx.execute(
            "DELETE FROM event_tickets WHERE id = ? AND checkin_status = 'unattended'",
            [extraTicket.id],
          );
        }
      }
      continue;
    }

    if (params.collectiveTicketMode === "group_single") {
      // Mode Kolektif - 1 Tiket Rombongan Terpadu
      const repName = (
        resolved.representativeName ??
        resolved.participants[0]?.name ??
        "Perwakilan Rohkris"
      ).slice(0, MAX_ATTENDEE_NAME_LENGTH);

      let primaryTicketId = respTickets[0]?.id ?? null;
      if (!primaryTicketId) {
        primaryTicketId = makeId();
        let newCode = generateTicketCode(params.eventSlug);
        for (let attempt = 0; attempt < 5; attempt += 1) {
          const dup = await tx.query<{ id: string }>(
            "SELECT id FROM event_tickets WHERE ticket_code = ? LIMIT 1",
            [newCode],
          );
          if (dup.length === 0) break;
          newCode = generateTicketCode(params.eventSlug);
        }
        await tx.execute(
          `INSERT INTO event_tickets
             (id, response_id, event_id, ticket_code, attendee_name, attendee_email,
              representative_name, representative_phone, participant_count, checkin_status)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'unattended')`,
          [
            primaryTicketId,
            resp.id,
            params.eventId,
            newCode,
            repName,
            resp.respondent_email,
            repName,
            resolved.representativePhone,
            headcount,
          ],
        );
      } else {
        await tx.execute(
          `UPDATE event_tickets
              SET attendee_name = ?, representative_name = ?, representative_phone = ?, participant_count = ?
            WHERE id = ?`,
          [repName, repName, resolved.representativePhone, headcount, primaryTicketId],
        );
        // Bersihkan tiket tambahan yang belum dipakai bila sebelumnya mode per_participant.
        for (const extraTicket of respTickets.slice(1)) {
          await tx.execute(
            "DELETE FROM event_tickets WHERE id = ? AND checkin_status = 'unattended'",
            [extraTicket.id],
          );
        }
      }

      // Sinkronkan baris ticket_participants via diff-based upsert (tidak menghapus & re-insert yang sudah ada)
      const oldMembers = await tx.query<{
        id: string;
        participant_name: string;
        checkin_status: "unattended" | "attended";
        checkin_at: string | null;
        checked_in_by: string | null;
      }>(
        "SELECT id, participant_name, checkin_status, checkin_at, checked_in_by FROM ticket_participants WHERE ticket_id = ? ORDER BY sort_order ASC",
        [primaryTicketId],
      );

      const usedOldIds = new Set<string>();
      for (let i = 0; i < resolved.participants.length; i += 1) {
        const p = resolved.participants[i]!;
        const matchedOld = oldMembers.find(
          (m) =>
            !usedOldIds.has(m.id) &&
            m.participant_name.trim().toLowerCase() === p.name.trim().toLowerCase(),
        );
        if (matchedOld) {
          usedOldIds.add(matchedOld.id);
          await tx.execute(
            `UPDATE ticket_participants
                SET sort_order = ?, participant_name = ?, participant_note = ?
              WHERE id = ?`,
            [i + 1, p.name.slice(0, MAX_ATTENDEE_NAME_LENGTH), p.note ?? null, matchedOld.id],
          );
        } else {
          await tx.execute(
            `INSERT INTO ticket_participants
               (id, ticket_id, sort_order, participant_name, participant_note, checkin_status, checkin_at, checked_in_by)
             VALUES (?, ?, ?, ?, ?, 'unattended', NULL, NULL)`,
            [
              makeId(),
              primaryTicketId,
              i + 1,
              p.name.slice(0, MAX_ATTENDEE_NAME_LENGTH),
              p.note ?? null,
            ],
          );
        }
      }

      const staleUnattendedIds = oldMembers
        .filter((m) => !usedOldIds.has(m.id) && m.checkin_status !== "attended")
        .map((m) => m.id);
      if (staleUnattendedIds.length > 0) {
        await tx.execute(
          `DELETE FROM ticket_participants WHERE ticket_id = ? AND id IN (${staleUnattendedIds.map(() => "?").join(", ")})`,
          [primaryTicketId, ...staleUnattendedIds],
        );
      }

      // Perbarui kuantitas kupon rombongan (total_qty = headcount)
      await tx.execute(
        `UPDATE ticket_benefits
            SET total_qty = ?,
                status = CASE WHEN claimed_qty >= ? THEN 'claimed' ELSE 'unclaimed' END
          WHERE ticket_id = ?`,
        [headcount, headcount, primaryTicketId],
      );
    } else {
      // Mode Kolektif - Tiket Terpisah per Peserta
      const repName = resolved.representativeName?.slice(0, MAX_ATTENDEE_NAME_LENGTH) ?? null;

      for (let i = 0; i < resolved.participants.length; i += 1) {
        const p = resolved.participants[i]!;
        const safeMemberName = p.name.slice(0, MAX_ATTENDEE_NAME_LENGTH);
        const existing = respTickets[i];

        if (existing) {
          await tx.execute(
            `UPDATE event_tickets
                SET attendee_name = ?, representative_name = ?, representative_phone = ?, participant_count = 1
              WHERE id = ?`,
            [safeMemberName, repName, resolved.representativePhone, existing.id],
          );
          await tx.execute("DELETE FROM ticket_participants WHERE ticket_id = ?", [existing.id]);
          await tx.execute(
            `UPDATE ticket_benefits
                SET total_qty = 1,
                    claimed_qty = CASE WHEN status = 'claimed' THEN 1 ELSE LEAST(claimed_qty, 1) END
              WHERE ticket_id = ?`,
            [existing.id],
          );
        } else {
          const newTicketId = makeId();
          let newCode = generateTicketCode(params.eventSlug);
          for (let attempt = 0; attempt < 5; attempt += 1) {
            const dup = await tx.query<{ id: string }>(
              "SELECT id FROM event_tickets WHERE ticket_code = ? LIMIT 1",
              [newCode],
            );
            if (dup.length === 0) break;
            newCode = generateTicketCode(params.eventSlug);
          }

          await tx.execute(
            `INSERT INTO event_tickets
               (id, response_id, event_id, ticket_code, attendee_name, attendee_email,
                representative_name, representative_phone, participant_count, checkin_status)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, 'unattended')`,
            [
              newTicketId,
              resp.id,
              params.eventId,
              newCode,
              safeMemberName,
              resp.respondent_email,
              repName,
              resolved.representativePhone,
            ],
          );

          for (const b of params.benefits) {
            const cleanKey = b.key.trim().toLowerCase().slice(0, MAX_BENEFIT_KEY_LENGTH);
            const cleanName = b.name.trim().slice(0, MAX_BENEFIT_NAME_LENGTH);
            if (!cleanKey || !cleanName) continue;
            await tx.execute(
              `INSERT INTO ticket_benefits (id, ticket_id, benefit_key, benefit_name, total_qty, claimed_qty, status)
               VALUES (?, ?, ?, ?, 1, 0, 'unclaimed')`,
              [makeId(), newTicketId, cleanKey, cleanName],
            );
          }
        }
      }
    }
  }

  await tx.execute("UPDATE event_forms SET response_count = ? WHERE id = ?", [
    totalHeadcount,
    params.formId,
  ]);
}
