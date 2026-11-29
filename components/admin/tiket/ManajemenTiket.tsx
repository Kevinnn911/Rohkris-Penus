// File: components/admin/tiket/ManajemenTiket.tsx

"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, useTransition } from "react";

import { AksiUnduhTiket } from "@/components/tiket/AksiUnduhTiket";
import { KartuETiket } from "@/components/tiket/KartuETiket";
import { Button } from "@/components/ui/Button";
import {
  IconAlert,
  IconChat,
  IconCheck,
  IconClose,
  IconCopy,
  IconEye,
  IconMail,
  IconSearch,
  IconTicket,
  IconUsers,
} from "@/components/ui/Icons";
import {
  dapatkanAsetPratinjauTiket,
  kirimUlangEmailTiket,
  konfirmasiKehadiran,
  konfirmasiKehadiranAnggota,
  konfirmasiKupon,
} from "@/lib/actions/scan-admin";
import { cn } from "@/lib/cn";
import type { TicketWithBenefits } from "@/lib/db/types";
import { toWhatsappChatUrl } from "@/lib/forms/collective";

type BenefitPatch = {
  claimedQty: number;
  claimedAt: string;
};

type LocalTicketPatch = {
  checkinAt?: string;
  attendedParticipantIds?: Record<string, string>;
  claimedBenefits?: Record<string, BenefitPatch>;
};

export function ManajemenTiket({
  eventId,
  eventTitle,
  eventSummary,
  eventDate,
  startAt,
  endAt,
  eventLocation,
  bannerUrl,
  ticketDesign,
  tickets: initialTickets,
}: {
  eventId: string;
  eventTitle: string;
  eventSummary?: string | null;
  eventDate: string | null;
  startAt?: string | null;
  endAt?: string | null;
  eventLocation: string | null;
  bannerUrl?: string | null;
  ticketDesign?: string | null;
  tickets: TicketWithBenefits[];
}) {
  const [localPatches, setLocalPatches] = useState<Record<string, LocalTicketPatch>>({});
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState<"all" | "unattended" | "attended">("all");
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [previewPngUrls, setPreviewPngUrls] = useState<{
    imageUrl: string;
    downloadUrl: string;
  } | null>(null);
  const [previewRev, setPreviewRev] = useState(0);
  const [loadingQr, setLoadingQr] = useState(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const [pending, startTransition] = useTransition();
  const [notif, setNotif] = useState<{ ok: boolean; message: string } | null>(null);

  const tickets = useMemo(() => {
    return initialTickets.map((t) => {
      const patch = localPatches[t.id];
      if (!patch) return t;

      const rawParticipants = t.participants ?? [];
      const memberMap = patch.attendedParticipantIds ?? {};
      const nextParticipants = rawParticipants.map((p) => {
        if (patch.checkinAt) {
          return {
            ...p,
            checkin_status: "attended" as const,
            checkin_at: p.checkin_at ?? patch.checkinAt,
          };
        }
        const memberAt = memberMap[p.id];
        if (memberAt) {
          return {
            ...p,
            checkin_status: "attended" as const,
            checkin_at: p.checkin_at ?? memberAt,
          };
        }
        return p;
      });

      const allMembersDone =
        nextParticipants.length > 0 &&
        nextParticipants.every((p) => p.checkin_status === "attended");
      const nextCheckinStatus =
        patch.checkinAt || allMembersDone ? ("attended" as const) : t.checkin_status;
      const nextCheckinAt = patch.checkinAt ?? t.checkin_at;

      const claimedMap = patch.claimedBenefits;
      const nextBenefits = claimedMap
        ? t.benefits.map((b) => {
            const bPatch = claimedMap[b.benefit_key];
            if (!bPatch) return b;
            const totalQty = Math.max(1, Number(b.total_qty ?? 1));
            const nextQty = Math.min(totalQty, bPatch.claimedQty);
            return {
              ...b,
              claimed_qty: nextQty,
              status: nextQty >= totalQty ? ("claimed" as const) : ("unclaimed" as const),
              claimed_at: bPatch.claimedAt,
            };
          })
        : t.benefits;

      return {
        ...t,
        checkin_status: nextCheckinStatus,
        checkin_at: nextCheckinAt,
        participants: nextParticipants,
        benefits: nextBenefits,
      };
    });
  }, [initialTickets, localPatches]);

  const selectedTicket = useMemo(
    () => (selectedTicketId ? (tickets.find((t) => t.id === selectedTicketId) ?? null) : null),
    [tickets, selectedTicketId],
  );

  useEffect(() => {
    if (!selectedTicketId) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setSelectedTicketId(null);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedTicketId]);

  // Filter daftar tiket (mendukung nama peserta, nama perwakilan, WA perwakilan, & daftar anggota)
  const filteredTickets = useMemo(() => {
    return tickets.filter((t) => {
      if (filterStatus === "unattended" && t.checkin_status !== "unattended") return false;
      if (filterStatus === "attended" && t.checkin_status !== "attended") return false;

      if (!search.trim()) return true;
      const term = search.toLowerCase();
      const inMembers = (t.participants ?? []).some(
        (p) =>
          p.participant_name.toLowerCase().includes(term) ||
          (p.participant_note && p.participant_note.toLowerCase().includes(term)),
      );
      return (
        t.ticket_code.toLowerCase().includes(term) ||
        t.attendee_name.toLowerCase().includes(term) ||
        (t.attendee_email && t.attendee_email.toLowerCase().includes(term)) ||
        (t.representative_name && t.representative_name.toLowerCase().includes(term)) ||
        (t.representative_phone && t.representative_phone.toLowerCase().includes(term)) ||
        inMembers
      );
    });
  }, [tickets, search, filterStatus]);

  // Statistik ringkas berbasis tiket & kepala peserta
  const stats = useMemo(() => {
    const totalTickets = tickets.length;
    let totalPeople = 0;
    let attendedPeople = 0;
    let totalBenefitUnits = 0;
    let claimedBenefitUnits = 0;

    for (const t of tickets) {
      const members = t.participants ?? [];
      const headcount = Math.max(1, Number(t.participant_count ?? (members.length || 1)));
      totalPeople += headcount;

      if (members.length > 0) {
        attendedPeople += members.filter((m) => m.checkin_status === "attended").length;
      } else if (t.checkin_status === "attended") {
        attendedPeople += headcount;
      }

      for (const b of t.benefits) {
        const bTotal = Math.max(1, Number(b.total_qty ?? 1));
        const bClaimed =
          b.status === "claimed" && !b.claimed_qty
            ? bTotal
            : Math.min(bTotal, Math.max(0, Number(b.claimed_qty ?? 0)));
        totalBenefitUnits += bTotal;
        claimedBenefitUnits += bClaimed;
      }
    }

    return {
      totalTickets,
      totalPeople,
      attendedPeople,
      unattendedPeople: Math.max(0, totalPeople - attendedPeople),
      totalBenefitUnits,
      claimedBenefitUnits,
    };
  }, [tickets]);

  async function bukaModalTiket(ticket: TicketWithBenefits) {
    setSelectedTicketId(ticket.id);
    setLoadingQr(true);
    setQrDataUrl(null);
    setPreviewPngUrls(null);
    try {
      const aset = await dapatkanAsetPratinjauTiket(ticket.ticket_code, ticketDesign);
      setQrDataUrl(aset.qrDataUrl);
      setPreviewPngUrls({
        imageUrl: aset.ticketImageUrl,
        downloadUrl: aset.ticketDownloadUrl,
      });
    } catch {
      setNotif({ ok: false, message: "Gagal memuat pratinjau tiket." });
    } finally {
      setLoadingQr(false);
    }
  }

  function salinKode(code: string) {
    navigator.clipboard.writeText(code).then(() => {
      setCopiedCode(code);
      setTimeout(() => setCopiedCode(null), 2000);
    });
  }

  function handleCheckin(ticketId: string) {
    startTransition(async () => {
      const res = await konfirmasiKehadiran(ticketId);
      if (res.ok) {
        const nowIso = new Date().toISOString();
        setLocalPatches((prev) => ({
          ...prev,
          [ticketId]: {
            ...prev[ticketId],
            checkinAt: nowIso,
          },
        }));
        setPreviewRev((r) => r + 1);
        setNotif({ ok: true, message: res.message });
      } else {
        setNotif({ ok: false, message: res.message });
      }
    });
  }

  function handleMemberCheckin(ticketId: string, participantId: string) {
    startTransition(async () => {
      const res = await konfirmasiKehadiranAnggota(ticketId, participantId);
      if (res.ok) {
        const nowIso = new Date().toISOString();
        setLocalPatches((prev) => {
          const existing = prev[ticketId] ?? {};
          return {
            ...prev,
            [ticketId]: {
              ...existing,
              checkinAt: res.allAttended ? (existing.checkinAt ?? nowIso) : existing.checkinAt,
              attendedParticipantIds: {
                ...(existing.attendedParticipantIds ?? {}),
                [participantId]: nowIso,
              },
            },
          };
        });
        setPreviewRev((r) => r + 1);
        setNotif({ ok: true, message: res.message });
      } else {
        setNotif({ ok: false, message: res.message });
      }
    });
  }

  function handleClaimBenefit(
    ticketId: string,
    benefitKey: string,
    currentClaimed: number,
    totalQty: number,
    qty: number | "all" = 1,
  ) {
    startTransition(async () => {
      const res = await konfirmasiKupon(ticketId, benefitKey, qty);
      if (res.ok) {
        const nowIso = new Date().toISOString();
        const nextClaimed =
          res.claimedQty ??
          (qty === "all" ? totalQty : Math.min(totalQty, currentClaimed + qty));
        setLocalPatches((prev) => {
          const existing = prev[ticketId] ?? {};
          return {
            ...prev,
            [ticketId]: {
              ...existing,
              claimedBenefits: {
                ...(existing.claimedBenefits ?? {}),
                [benefitKey]: {
                  claimedQty: nextClaimed,
                  claimedAt: nowIso,
                },
              },
            },
          };
        });
        setPreviewRev((r) => r + 1);
        setNotif({ ok: true, message: res.message });
      } else {
        setNotif({ ok: false, message: res.message });
      }
    });
  }

  function handleKirimUlangEmail(ticketId: string) {
    startTransition(async () => {
      setNotif(null);
      const res = await kirimUlangEmailTiket(ticketId);
      setNotif(res);
    });
  }

  return (
    <div className="space-y-6">
      {/* Notifikasi feedback */}
      {notif ? (
        <div
          role={notif.ok ? "status" : "alert"}
          className={cn(
            "flex items-start justify-between gap-3 rounded-2xl border px-4 py-3 text-sm font-medium",
            notif.ok
              ? "border-sage-300 bg-sage-100 text-sage-800"
              : "border-danger-600/20 bg-danger-50 text-danger-700",
          )}
        >
          <div className="flex items-center gap-2">
            {notif.ok ? (
              <IconCheck className="size-4 shrink-0 text-sage-700" />
            ) : (
              <IconAlert className="size-4 shrink-0" />
            )}
            <span>{notif.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setNotif(null)}
            className="text-xs font-semibold underline underline-offset-4"
          >
            Tutup
          </button>
        </div>
      ) : null}

      {/* Kartu Ringkasan Statistik */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="rounded-2xl border border-navy-200/80 bg-white p-4">
          <p className="text-xs font-medium tracking-wider text-navy-500 uppercase">Total Peserta</p>
          <p className="mt-1 text-2xl font-bold text-navy-950 tabular-nums">
            {stats.totalPeople}
            {stats.totalPeople !== stats.totalTickets ? (
              <span className="ml-1.5 text-xs font-normal text-navy-500">
                ({stats.totalTickets} tiket)
              </span>
            ) : null}
          </p>
        </div>
        <div className="rounded-2xl border border-navy-200/80 bg-white p-4">
          <p className="text-xs font-medium tracking-wider text-sage-700 uppercase">Hadir (Check-in)</p>
          <p className="mt-1 text-2xl font-bold text-sage-700 tabular-nums">{stats.attendedPeople}</p>
        </div>
        <div className="rounded-2xl border border-navy-200/80 bg-white p-4">
          <p className="text-xs font-medium tracking-wider text-amber-700 uppercase">Belum Hadir</p>
          <p className="mt-1 text-2xl font-bold text-amber-700 tabular-nums">{stats.unattendedPeople}</p>
        </div>
        <div className="rounded-2xl border border-navy-200/80 bg-white p-4">
          <p className="text-xs font-medium tracking-wider text-navy-500 uppercase">Kupon Ditukar</p>
          <p className="mt-1 text-2xl font-bold text-navy-950 tabular-nums">
            {stats.claimedBenefitUnits}
            <span className="text-xs font-normal text-navy-400"> / {stats.totalBenefitUnits}</span>
          </p>
        </div>
      </div>

      {/* Bilah Pencarian & Filter */}
      <div className="flex flex-col gap-3 rounded-2xl border border-navy-200/80 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative max-w-md flex-1">
          <input
            type="text"
            value={search}
            placeholder="Cari kode tiket, perwakilan, anggota peserta, WA, atau email..."
            onChange={(e) => setSearch(e.target.value)}
            className="min-h-11 w-full rounded-full border border-navy-200 bg-navy-50/50 pr-4 pl-10 text-sm text-navy-950 placeholder:text-navy-400 focus:border-navy-950 focus:bg-white focus:ring-2 focus:ring-gold-200 focus:outline-none"
          />
          <IconSearch className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-navy-400" />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-full bg-navy-100/70 p-1">
            {(
              [
                { id: "all", label: "Semua" },
                { id: "unattended", label: "Belum Hadir" },
                { id: "attended", label: "Hadir" },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilterStatus(f.id)}
                className={cn(
                  "pressable rounded-full px-3 py-1 text-xs font-medium transition-colors",
                  filterStatus === f.id
                    ? "bg-navy-950 text-white shadow-sm"
                    : "text-navy-700 hover:bg-navy-200/60 hover:text-navy-950",
                )}
              >
                {f.label}
              </button>
            ))}
          </div>

          <Link
            href={`/admin/kegiatan/${eventId}/scan`}
            className="pressable inline-flex min-h-10 items-center gap-2 rounded-full bg-navy-950 px-4 text-sm font-medium text-white shadow-sm hover:bg-navy-900"
          >
            <IconTicket className="size-4" />
            Buka Pemindai Tiket
          </Link>
        </div>
      </div>

      {/* Tabel Tiket */}
      {filteredTickets.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-navy-300 bg-white p-12 text-center">
          <IconUsers className="mx-auto size-10 text-navy-300" />
          <h3 className="mt-3 text-base font-semibold text-navy-950">Tidak ada tiket yang cocok</h3>
          <p className="mt-1 text-sm text-navy-600">
            {search.trim()
              ? "Coba ubah kata kunci pencarian Anda."
              : "Belum ada tiket yang diterbitkan untuk kegiatan ini."}
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-navy-200/80 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-navy-900">
              <thead className="border-b border-navy-200 bg-navy-50/75 text-xs font-semibold tracking-wider text-navy-600 uppercase">
                <tr>
                  <th scope="col" className="px-5 py-3.5">
                    Kode Tiket
                  </th>
                  <th scope="col" className="px-5 py-3.5">
                    Perwakilan & Daftar Peserta
                  </th>
                  <th scope="col" className="px-5 py-3.5">
                    Presensi
                  </th>
                  <th scope="col" className="px-5 py-3.5">
                    Status Kupon
                  </th>
                  <th scope="col" className="px-5 py-3.5 text-right">
                    Aksi
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-navy-100">
                {filteredTickets.map((t) => {
                  const isAttended = t.checkin_status === "attended";
                  const members = t.participants ?? [];
                  const headcount = Math.max(1, Number(t.participant_count ?? (members.length || 1)));
                  const attendedMembers = members.filter((m) => m.checkin_status === "attended").length;
                  const waUrl = t.representative_phone
                    ? toWhatsappChatUrl(t.representative_phone)
                    : t.attendee_phone
                      ? toWhatsappChatUrl(t.attendee_phone)
                      : null;

                  return (
                    <tr key={t.id} className="align-top transition-colors hover:bg-navy-50/50">
                      <td className="px-5 py-4 font-mono font-medium whitespace-nowrap text-navy-950">
                        <div className="flex items-center gap-2">
                          <span className="rounded bg-navy-100 px-2 py-1 text-xs">{t.ticket_code}</span>
                          <button
                            type="button"
                            onClick={() => salinKode(t.ticket_code)}
                            title="Salin kode tiket"
                            className="text-navy-400 hover:text-navy-700"
                          >
                            <IconCopy className="size-3.5" />
                          </button>
                          {copiedCode === t.ticket_code ? (
                            <span className="text-[10px] text-sage-700">Tersalin</span>
                          ) : null}
                        </div>
                      </td>

                      <td className="px-5 py-4">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-semibold text-navy-950">{t.attendee_name}</p>
                          {headcount > 1 ? (
                            <span className="rounded-full border border-navy-950 bg-gold-200 px-2 py-0.5 text-[10px] font-extrabold text-navy-950">
                              {headcount} Peserta
                            </span>
                          ) : null}
                        </div>

                        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-navy-500">
                          <span>{t.attendee_email ?? "Tanpa email"}</span>
                          {t.representative_name &&
                          t.representative_name.toLowerCase() !== t.attendee_name.toLowerCase() ? (
                            <span>PJ: {t.representative_name}</span>
                          ) : null}
                          {waUrl ? (
                            <a
                              href={waUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 font-semibold text-sage-700 hover:underline"
                            >
                              <IconChat className="size-3" />
                              WA: {t.representative_phone ?? t.attendee_phone}
                            </a>
                          ) : null}
                        </div>

                        {members.length > 0 ? (
                          <div className="mt-2 rounded-xl border border-navy-200/70 bg-ivory-50 px-3 py-2 text-xs">
                            <p className="text-[10px] font-bold tracking-wider text-navy-500 uppercase">
                              Anggota Rombongan ({members.length} Orang):
                            </p>
                            <ol className="mt-1 grid gap-x-4 gap-y-0.5 sm:grid-cols-2">
                              {members.map((m, idx) => (
                                <li key={m.id} className="truncate text-navy-800">
                                  <span className="font-mono text-[11px] text-navy-400">{idx + 1}.</span>{" "}
                                  <span className="font-medium text-navy-950">{m.participant_name}</span>
                                  {m.participant_note ? (
                                    <span className="text-navy-500"> ({m.participant_note})</span>
                                  ) : null}
                                  {m.checkin_status === "attended" ? (
                                    <span className="ml-1 text-[10px] font-bold text-sage-700">
                                      [Hadir]
                                    </span>
                                  ) : null}
                                </li>
                              ))}
                            </ol>
                          </div>
                        ) : null}
                      </td>

                      <td className="px-5 py-4 whitespace-nowrap">
                        {isAttended ? (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-sage-100 px-2.5 py-1 text-xs font-semibold text-sage-800">
                            <IconCheck className="size-3" />
                            Hadir
                          </span>
                        ) : members.length > 0 && attendedMembers > 0 ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-800 tabular-nums">
                            Sebagian ({attendedMembers}/{members.length})
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-800">
                            Belum Hadir
                          </span>
                        )}
                        {t.checkin_at ? (
                          <p className="mt-0.5 text-[11px] text-navy-400 tabular-nums">
                            {new Date(t.checkin_at).toLocaleTimeString("id-ID", {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                            {t.checked_in_by_name ? ` oleh ${t.checked_in_by_name}` : ""}
                          </p>
                        ) : null}
                      </td>

                      <td className="px-5 py-4">
                        {t.benefits.length === 0 ? (
                          <span className="text-xs text-navy-400">Tanpa kupon</span>
                        ) : (
                          <div className="flex flex-wrap gap-1.5">
                            {t.benefits.map((b) => {
                              const totalQty = Math.max(1, Number(b.total_qty ?? 1));
                              const claimedQty =
                                b.status === "claimed" && !b.claimed_qty
                                  ? totalQty
                                  : Math.min(totalQty, Math.max(0, Number(b.claimed_qty ?? 0)));
                              const done = b.status === "claimed" || claimedQty >= totalQty;
                              return (
                                <span
                                  key={b.id}
                                  className={cn(
                                    "inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-medium tabular-nums",
                                    done
                                      ? "bg-sage-50 text-sage-700 ring-1 ring-inset ring-sage-300"
                                      : "bg-navy-50 text-navy-700 ring-1 ring-inset ring-navy-200",
                                  )}
                                >
                                  {b.benefit_name}:{" "}
                                  {totalQty > 1
                                    ? `${claimedQty}/${totalQty}`
                                    : done
                                      ? "Ditukar"
                                      : "Belum"}
                                </span>
                              );
                            })}
                          </div>
                        )}
                      </td>

                      <td className="px-5 py-4 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => bukaModalTiket(t)}
                            className="pressable inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold text-navy-800 ring-1 ring-inset ring-navy-300 hover:bg-navy-50 hover:text-navy-950"
                          >
                            <IconEye className="size-3.5" />
                            Lihat Tiket
                          </button>

                          {t.attendee_email ? (
                            <button
                              type="button"
                              disabled={pending}
                              onClick={() => handleKirimUlangEmail(t.id)}
                              title="Kirim ulang tiket ke email peserta"
                              className="pressable inline-flex size-8 items-center justify-center rounded-full text-navy-600 ring-1 ring-inset ring-navy-300 hover:bg-navy-50 hover:text-navy-950 disabled:opacity-50"
                            >
                              <IconMail className="size-3.5" />
                            </button>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal Tiket Cadangan Server */}
      {selectedTicket ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="judul-modal-tiket"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setSelectedTicketId(null);
            }
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/60 p-4 backdrop-blur-sm"
        >
          <div className="relative max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-3xl bg-ivory-100 p-5 shadow-2xl sm:p-7">
            <div className="flex items-center justify-between border-b border-navy-200/80 pb-4 print:hidden">
              <div>
                <h3 id="judul-modal-tiket" className="text-lg font-bold text-navy-950">
                  Tiket Cadangan Server
                </h3>
                <p className="text-xs text-navy-600">
                  Digunakan bila E-Tiket peserta hilang atau perlu diunduh/dicetak ulang oleh panitia.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedTicketId(null)}
                className="rounded-full p-2 text-navy-500 hover:bg-white hover:text-navy-950"
              >
                <span className="sr-only">Tutup modal</span>
                <IconClose className="size-5" />
              </button>
            </div>

            <div className="mt-6 space-y-6">
              {loadingQr || !qrDataUrl ? (
                <div className="flex h-64 items-center justify-center rounded-2xl bg-white">
                  <p className="text-sm font-medium text-navy-600">Menghasilkan kode QR tiket...</p>
                </div>
              ) : (
                <div className="flex flex-col items-center">
                  <KartuETiket
                    ticketCode={selectedTicket.ticket_code}
                    ticketDesign={ticketDesign}
                    attendeeName={selectedTicket.attendee_name}
                    attendeeEmail={selectedTicket.attendee_email}
                    attendeePhone={selectedTicket.attendee_phone}
                    attendeeOrg={selectedTicket.attendee_org}
                    representativeName={selectedTicket.representative_name}
                    representativePhone={selectedTicket.representative_phone}
                    participantCount={Math.max(1, Number(selectedTicket.participant_count ?? 1))}
                    participants={(selectedTicket.participants ?? []).map((p) => ({
                      name: p.participant_name,
                      note: p.participant_note,
                      checkinStatus: p.checkin_status,
                    }))}
                    eventTitle={eventTitle}
                    eventSummary={eventSummary}
                    eventDate={eventDate}
                    startAt={startAt}
                    endAt={endAt}
                    eventLocation={eventLocation}
                    bannerUrl={bannerUrl}
                    ticketImageUrl={
                      previewPngUrls ? `${previewPngUrls.imageUrl}&rev=${previewRev}` : null
                    }
                    checkinStatus={selectedTicket.checkin_status}
                    benefits={selectedTicket.benefits.map((b) => ({
                      key: b.benefit_key,
                      name: b.benefit_name,
                      totalQty: Math.max(1, Number(b.total_qty ?? 1)),
                      claimedQty: Math.max(0, Number(b.claimed_qty ?? 0)),
                      status: b.status,
                    }))}
                    qrDataUrl={qrDataUrl}
                    aksiTambahan={
                      <AksiUnduhTiket
                        ticketCode={selectedTicket.ticket_code}
                        ticketDesign={ticketDesign}
                        attendeeName={selectedTicket.attendee_name}
                        attendeeEmail={selectedTicket.attendee_email}
                        attendeePhone={selectedTicket.attendee_phone}
                        attendeeOrg={selectedTicket.attendee_org}
                        representativeName={selectedTicket.representative_name}
                        representativePhone={selectedTicket.representative_phone}
                        participantCount={Math.max(1, Number(selectedTicket.participant_count ?? 1))}
                        participants={(selectedTicket.participants ?? []).map((p) => ({
                          name: p.participant_name,
                          note: p.participant_note,
                          checkinStatus: p.checkin_status,
                        }))}
                        eventTitle={eventTitle}
                        eventSummary={eventSummary}
                        eventDate={eventDate}
                        startAt={startAt}
                        endAt={endAt}
                        eventLocation={eventLocation}
                        bannerUrl={bannerUrl}
                        ticketDownloadUrl={
                          previewPngUrls ? `${previewPngUrls.downloadUrl}&rev=${previewRev}` : null
                        }
                        checkinStatus={selectedTicket.checkin_status}
                        benefits={selectedTicket.benefits.map((b) => ({
                          key: b.benefit_key,
                          name: b.benefit_name,
                          totalQty: Math.max(1, Number(b.total_qty ?? 1)),
                          claimedQty: Math.max(0, Number(b.claimed_qty ?? 0)),
                          status: b.status,
                        }))}
                        qrDataUrl={qrDataUrl}
                      />
                    }
                  />
                </div>
              )}

              {/* Tombol Aksi Cepat Panitia */}
              <div className="space-y-4 rounded-2xl border border-navy-200/80 bg-white p-4 print:hidden">
                <p className="text-xs font-semibold tracking-wider text-navy-600 uppercase">
                  Aksi Panitia Langsung
                </p>

                {(selectedTicket.participants ?? []).length > 0 ? (
                  <div className="space-y-2 rounded-xl border border-navy-100 bg-ivory-50 p-3">
                    <p className="text-xs font-bold text-navy-800">Presensi Anggota Rombongan</p>
                    <ul className="divide-y divide-navy-100 text-xs">
                      {(selectedTicket.participants ?? []).map((member, idx) => (
                        <li
                          key={member.id}
                          className="flex items-center justify-between gap-2 py-2"
                        >
                          <span className="font-medium text-navy-900">
                            {idx + 1}. {member.participant_name}
                            {member.participant_note ? ` (${member.participant_note})` : ""}
                          </span>
                          {member.checkin_status === "attended" ? (
                            <span className="rounded-full bg-sage-100 px-2.5 py-0.5 text-[11px] font-bold text-sage-800">
                              Sudah Hadir
                            </span>
                          ) : (
                            <Button
                              type="button"
                              size="sm"
                              variant="secondary"
                              disabled={pending}
                              onClick={() => handleMemberCheckin(selectedTicket.id, member.id)}
                            >
                              Hadir
                            </Button>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}

                <div className="flex flex-wrap gap-2">
                  {selectedTicket.checkin_status === "unattended" ||
                  (selectedTicket.participants ?? []).some(
                    (p) => p.checkin_status === "unattended",
                  ) ? (
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => handleCheckin(selectedTicket.id)}
                      disabled={pending}
                    >
                      <IconCheck className="size-4" />
                      {(selectedTicket.participants ?? []).length > 1
                        ? "Hadir Semua Rombongan"
                        : "Konfirmasi Presensi (Check-in)"}
                    </Button>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-sage-100 px-3 py-1.5 text-xs font-semibold text-sage-800">
                      <IconCheck className="size-3.5" />
                      Sudah Check-in Lengkap
                    </span>
                  )}

                  {selectedTicket.benefits.map((b) => {
                    const totalQty = Math.max(1, Number(b.total_qty ?? 1));
                    const claimedQty =
                      b.status === "claimed" && !b.claimed_qty
                        ? totalQty
                        : Math.min(totalQty, Math.max(0, Number(b.claimed_qty ?? 0)));
                    const done = b.status === "claimed" || claimedQty >= totalQty;
                    return (
                      <Button
                        key={b.id}
                        type="button"
                        variant="secondary"
                        size="sm"
                        disabled={done || pending}
                        onClick={() =>
                          handleClaimBenefit(
                            selectedTicket.id,
                            b.benefit_key,
                            claimedQty,
                            totalQty,
                            1,
                          )
                        }
                      >
                        {done
                          ? `${b.benefit_name} (${totalQty > 1 ? `${totalQty}/${totalQty}` : "Sudah Ditukar"})`
                          : totalQty > 1
                            ? `+1 Tukar ${b.benefit_name} (${claimedQty}/${totalQty})`
                            : `Tukar ${b.benefit_name}`}
                      </Button>
                    );
                  })}

                  {selectedTicket.attendee_email ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={pending}
                      onClick={() => handleKirimUlangEmail(selectedTicket.id)}
                    >
                      <IconMail className="size-4" />
                      Kirim Ulang Email
                    </Button>
                  ) : null}
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
