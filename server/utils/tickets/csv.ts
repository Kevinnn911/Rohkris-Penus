// File: server/utils/tickets/csv.ts

import type { TicketWithBenefits } from "#shared/types/db";
import {
  CSV_BOM,
  csvCell,
  formatWaktuCsv,
  type CsvDelimiter,
} from "~~/server/utils/forms/csv";

/**
 * Ekspor rekap E-Tiket, presensi (check-in), daftar anggota rombongan, dan penukaran kupon
 * ke berkas CSV siap buka di Google Sheets maupun Microsoft Excel lokal Indonesia.
 *
 * - Memakai UTF-8 BOM + proteksi formula injection lewat `csvCell`.
 * - Seluruh waktu diformat dalam WIB (Asia/Jakarta).
 */

type BenefitColumnMeta = {
  key: string;
  name: string;
};

function collectBenefitColumns(tickets: readonly TicketWithBenefits[]): BenefitColumnMeta[] {
  const seen = new Map<string, string>();
  for (const t of tickets) {
    for (const b of t.benefits) {
      if (!seen.has(b.benefit_key)) {
        seen.set(b.benefit_key, b.benefit_name);
      }
    }
  }
  return [...seen.entries()].map(([key, name]) => ({ key, name }));
}

function resolveAttendedHeadcount(ticket: TicketWithBenefits): {
  total: number;
  attended: number;
  statusLabel: string;
} {
  const members = ticket.participants ?? [];
  const total = Math.max(1, Number(ticket.participant_count ?? (members.length || 1)));

  if (members.length > 0) {
    const attended = members.filter((m) => m.checkin_status === "attended").length;
    if (attended >= members.length) {
      return { total, attended: total, statusLabel: "Hadir" };
    }
    if (attended > 0) {
      return {
        total,
        attended,
        statusLabel: `Sebagian (${attended}/${members.length})`,
      };
    }
    return { total, attended: 0, statusLabel: "Belum Hadir" };
  }

  if (ticket.checkin_status === "attended") {
    return { total, attended: total, statusLabel: "Hadir" };
  }
  return { total, attended: 0, statusLabel: "Belum Hadir" };
}

function formatBenefitCell(ticket: TicketWithBenefits, benefitKey: string): string {
  const found = ticket.benefits.find((b) => b.benefit_key === benefitKey);
  if (!found) return "";
  const totalQty = Math.max(1, Number(found.total_qty ?? 1));
  const claimedQty =
    found.status === "claimed" && !found.claimed_qty
      ? totalQty
      : Math.min(totalQty, Math.max(0, Number(found.claimed_qty ?? 0)));
  if (totalQty > 1) {
    return `${claimedQty}/${totalQty}`;
  }
  return found.status === "claimed" || claimedQty >= totalQty ? "Ditukar" : "Belum";
}

export function buildTicketsCsv(
  tickets: readonly TicketWithBenefits[],
  opts: { delimiter?: CsvDelimiter } = {},
): string {
  const delimiter = opts.delimiter ?? ",";
  const benefitColumns = collectBenefitColumns(tickets);
  const hasGroupMembers = tickets.some((t) => (t.participants ?? []).length > 0);
  const hasRepresentative = tickets.some((t) => Boolean(t.representative_name?.trim()));

  const header: string[] = [
    "Kode Tiket",
    "Nama Peserta",
    "Jenis Tiket",
    "Jumlah Peserta",
    "Asal / Instansi",
  ];
  if (hasRepresentative) {
    header.push("Perwakilan (PJ)");
  }
  header.push(
    "No. WA / Telepon",
    "Email",
    "Status Presensi",
    "Jumlah Hadir",
    "Waktu Check-in (WIB)",
    "Dicatat Oleh",
  );
  if (hasGroupMembers) {
    header.push("Daftar Anggota & Presensi");
  }
  for (const col of benefitColumns) {
    header.push(`Kupon: ${col.name}`);
  }
  header.push("Waktu Terbit (WIB)");

  const rows: string[][] = [header];

  // Urutkan dari yang paling awal mendaftar agar cocok untuk lembar absensi
  const ordered = [...tickets].reverse();
  for (const t of ordered) {
    const members = t.participants ?? [];
    const { total, attended, statusLabel } = resolveAttendedHeadcount(t);
    const isGroup = total > 1 || members.length > 0;
    const phone = t.representative_phone ?? t.attendee_phone ?? "";

    const row: string[] = [
      t.ticket_code,
      t.attendee_name,
      isGroup ? "Rombongan" : "Individu",
      String(total),
      t.attendee_org ?? "",
    ];
    if (hasRepresentative) {
      row.push(t.representative_name ?? "");
    }
    row.push(
      phone,
      t.attendee_email ?? "",
      statusLabel,
      String(attended),
      formatWaktuCsv(t.checkin_at),
      t.checked_in_by_name ?? "",
    );
    if (hasGroupMembers) {
      const daftarAnggota = members
        .map((m, idx) => {
          const note = m.participant_note ? ` (${m.participant_note})` : "";
          const badge = m.checkin_status === "attended" ? "[Hadir]" : "[Belum]";
          return `${idx + 1}. ${m.participant_name}${note} ${badge}`;
        })
        .join("\n");
      row.push(daftarAnggota);
    }
    for (const col of benefitColumns) {
      row.push(formatBenefitCell(t, col.key));
    }
    row.push(formatWaktuCsv(t.created_at));
    rows.push(row);
  }

  return (
    CSV_BOM +
    rows.map((r) => r.map((cell) => csvCell(cell, delimiter)).join(delimiter)).join("\r\n") +
    "\r\n"
  );
}

/** Nama berkas unduhan aman: "presensi-<slug>-<YYYYMMDD>.csv". */
export function ticketsCsvFileName(slug: string, now: Date): string {
  const tgl = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" })
    .format(now)
    .replace(/-/g, "");
  const aman = slug.replace(/[^a-z0-9-]/g, "").slice(0, 80) || "kegiatan";
  return `presensi-${aman}-${tgl}.csv`;
}
