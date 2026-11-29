// File: components/admin/tiket/GaleriDesainTiket.tsx

"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";

import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import {
  IconAlert,
  IconArrowUpRight,
  IconCheck,
  IconClose,
  IconEye,
  IconTicket,
  IconUsers,
} from "@/components/ui/Icons";
import { terapkanDesainTiketEvent } from "@/lib/actions/events";
import { cn } from "@/lib/cn";
import {
  TICKET_DESIGNS,
  normalizeTicketDesign,
  type TicketDesignId,
  type TicketDesignMeta,
} from "@/lib/tickets/designs";

export type EventUntukDesainTiket = {
  id: string;
  title: string;
  slug: string;
  category: string;
  status: "draft" | "published" | "archived" | "cancelled";
  registration_mode: "external" | "internal";
  ticket_design?: string | null;
};

type PreviewMode = "single" | "group";

const STATUS_LABEL: Record<EventUntukDesainTiket["status"], string> = {
  published: "Terbit",
  draft: "Draft",
  archived: "Arsip",
  cancelled: "Dibatalkan",
};

export function GaleriDesainTiket({
  events: initialEvents,
}: {
  events: EventUntukDesainTiket[];
}) {
  const router = useRouter();
  const [events, setEvents] = useState<EventUntukDesainTiket[]>(initialEvents);
  const [globalMode, setGlobalMode] = useState<PreviewMode>("single");
  const [selectedEventByDesign, setSelectedEventByDesign] = useState<Record<string, string>>(() => {
    const firstEventId = initialEvents[0]?.id ?? "";
    return {
      classic: firstEventId,
      natal: firstEventId,
    };
  });
  const [zoomDesign, setZoomDesign] = useState<{
    design: TicketDesignMeta;
    mode: PreviewMode;
  } | null>(null);
  const [pending, startTransition] = useTransition();
  const [notif, setNotif] = useState<{ ok: boolean; message: string } | null>(null);

  const eventsByDesign = useMemo(() => {
    const map: Record<TicketDesignId, EventUntukDesainTiket[]> = {
      classic: [],
      natal: [],
    };
    for (const ev of events) {
      const d = normalizeTicketDesign(ev.ticket_design);
      map[d].push(ev);
    }
    return map;
  }, [events]);

  function handleApplyDesign(designId: TicketDesignId) {
    const targetEventId = selectedEventByDesign[designId] ?? "";
    if (!targetEventId) {
      setNotif({ ok: false, message: "Pilih kegiatan terlebih dahulu dari daftar pilihan." });
      return;
    }

    setNotif(null);
    startTransition(async () => {
      const res = await terapkanDesainTiketEvent(targetEventId, designId);
      setNotif({ ok: res.ok, message: res.message });
      if (res.ok) {
        setEvents((prev) =>
          prev.map((ev) => (ev.id === targetEventId ? { ...ev, ticket_design: designId } : ev)),
        );
        router.refresh();
      }
    });
  }

  return (
    <div className="space-y-8">
      {/* Bilah Mode Pratinjau & Ringkasan Katalog */}
      <div className="flex flex-col gap-4 rounded-2xl border border-navy-200/80 bg-white p-5 shadow-soft sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-gold-200 px-3 py-1 text-xs font-extrabold tracking-wider text-navy-950 uppercase">
              <IconTicket className="size-3.5" />
              {TICKET_DESIGNS.length} Desain Tersimpan
            </span>
            <span className="text-xs font-medium text-navy-500">
              Resolusi Cetak 1800 x 1012 px (16:9)
            </span>
          </div>
          <p className="text-sm leading-relaxed text-navy-600">
            Seluruh desain E-Tiket yang pernah dibuat di dalam kode tersimpan permanen di sini. Anda
            dapat melihat pratinjau ukuran asli, mengunduh sampel PNG, atau menerapkannya langsung ke
            kegiatan mana pun tanpa harus mendesain ulang.
          </p>
        </div>

        <div className="flex shrink-0 flex-col gap-1.5 sm:items-end">
          <span className="text-[11px] font-bold tracking-wider text-navy-500 uppercase">
            Mode Pratinjau Kartu
          </span>
          <div
            role="group"
            aria-label="Mode pratinjau desain tiket"
            className="inline-flex rounded-full bg-navy-100/80 p-1 ring-1 ring-inset ring-navy-200"
          >
            <button
              type="button"
              onClick={() => setGlobalMode("single")}
              className={cn(
                "pressable inline-flex min-h-9 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold transition-colors",
                globalMode === "single"
                  ? "bg-navy-950 text-white shadow-sm"
                  : "text-navy-700 hover:text-navy-950",
              )}
            >
              <IconTicket className="size-3.5" />
              Tiket Individu
            </button>
            <button
              type="button"
              onClick={() => setGlobalMode("group")}
              className={cn(
                "pressable inline-flex min-h-9 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold transition-colors",
                globalMode === "group"
                  ? "bg-navy-950 text-white shadow-sm"
                  : "text-navy-700 hover:text-navy-950",
              )}
            >
              <IconUsers className="size-3.5" />
              Rombongan (6 Peserta)
            </button>
          </div>
        </div>
      </div>

      {/* Notifikasi Status Penerapan */}
      {notif ? (
        <div
          role={notif.ok ? "status" : "alert"}
          className={cn(
            "flex items-start justify-between gap-3 rounded-2xl border px-4 py-3.5 text-sm font-medium",
            notif.ok
              ? "border-sage-300 bg-sage-100 text-sage-800"
              : "border-danger-600/20 bg-danger-50 text-danger-700",
          )}
        >
          <div className="flex items-center gap-2.5">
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

      {/* Daftar Katalog Desain Tiket */}
      <div className="space-y-8">
        {TICKET_DESIGNS.map((design) => {
          const previewUrl = `/admin/desain-tiket/preview?design=${encodeURIComponent(design.id)}&mode=${globalMode}&v=16`;
          const downloadUrl = `/admin/desain-tiket/preview?design=${encodeURIComponent(design.id)}&mode=${globalMode}&download=1&v=16`;
          const usedByEvents = eventsByDesign[design.id] ?? [];
          const selectedEventId = selectedEventByDesign[design.id] ?? "";

          return (
            <article
              key={design.id}
              className="overflow-hidden rounded-3xl border border-navy-200/90 bg-white shadow-soft"
            >
              {/* Kepala Kartu Desain */}
              <div className="flex flex-col gap-4 border-b border-navy-100 bg-ivory-50/70 px-5 py-5 sm:flex-row sm:items-start sm:justify-between sm:px-7">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h2 className="text-xl font-bold text-navy-950">{design.name}</h2>
                    <span className="rounded-full bg-navy-950 px-2.5 py-0.5 text-[11px] font-bold tracking-wider text-gold-200 uppercase">
                      {design.badge}
                    </span>
                    <code className="rounded-md bg-navy-100 px-2 py-0.5 font-mono text-xs font-semibold text-navy-700">
                      ID: {design.id}
                    </code>
                  </div>
                  <p className="max-w-3xl text-sm leading-relaxed text-navy-600">
                    {design.description}
                  </p>
                </div>

                {/* Palet Warna & Aksi Sampel */}
                <div className="flex shrink-0 flex-wrap items-center gap-2.5">
                  <div
                    className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 ring-1 ring-inset ring-navy-200"
                    title="Palet warna utama desain tiket"
                  >
                    <span
                      aria-hidden="true"
                      className="size-4 rounded-full ring-1 ring-navy-950/20"
                      style={{ backgroundColor: design.swatches.primary }}
                    />
                    <span
                      aria-hidden="true"
                      className="size-4 rounded-full ring-1 ring-navy-950/20"
                      style={{ backgroundColor: design.swatches.accent }}
                    />
                    <span
                      aria-hidden="true"
                      className="size-4 rounded-full ring-1 ring-navy-950/20"
                      style={{ backgroundColor: design.swatches.stub }}
                    />
                    <span className="ml-1 text-xs font-semibold text-navy-700">
                      {design.shortLabel}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => setZoomDesign({ design, mode: globalMode })}
                    className="pressable inline-flex min-h-9 items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-xs font-semibold text-navy-900 ring-1 ring-inset ring-navy-300 hover:bg-navy-50"
                  >
                    <IconEye className="size-3.5" />
                    Perbesar
                  </button>

                  <a
                    href={downloadUrl}
                    download
                    className="pressable inline-flex min-h-9 items-center gap-1.5 rounded-full bg-navy-950 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-navy-800"
                  >
                    <IconTicket className="size-3.5" />
                    Unduh Sampel PNG
                  </a>
                </div>
              </div>

              {/* Kanvas Pratinjau PNG Asli 1800px */}
              <div className="bg-navy-950/5 p-4 sm:p-7">
                <div className="mx-auto max-w-4xl">
                  <button
                    type="button"
                    onClick={() => setZoomDesign({ design, mode: globalMode })}
                    className="group relative block w-full overflow-hidden rounded-2xl focus:ring-4 focus:ring-gold-300 focus:outline-none"
                    title="Klik untuk memperbesar pratinjau tiket"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      key={`${design.id}-${globalMode}`}
                      src={previewUrl}
                      alt={`Pratinjau ${design.name} (${globalMode === "group" ? "Rombongan" : "Individu"})`}
                      width={1800}
                      height={1012}
                      className="block h-auto w-full select-none drop-shadow-[0_14px_28px_rgba(14,22,40,0.18)] transition-transform duration-200 group-hover:scale-[1.005]"
                    />
                  </button>
                </div>
              </div>

              {/* Kaki Kartu: Daftar Kegiatan Pemakai & Tombol Terapkan Cepat */}
              <div className="grid gap-6 border-t border-navy-100 bg-white px-5 py-5 sm:px-7 lg:grid-cols-12 lg:items-center">
                {/* Daftar kegiatan yang sedang memakai desain ini */}
                <div className="space-y-2 lg:col-span-7">
                  <p className="text-xs font-bold tracking-wider text-navy-500 uppercase">
                    Kegiatan yang Memakai Desain Ini ({usedByEvents.length})
                  </p>
                  {usedByEvents.length === 0 ? (
                    <p className="text-sm text-navy-500">
                      Belum ada kegiatan yang menggunakan desain ini.
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {usedByEvents.map((ev) => (
                        <div
                          key={ev.id}
                          className="inline-flex items-center gap-2 rounded-full border border-navy-200 bg-ivory-50 px-3 py-1.5 text-xs"
                        >
                          <Link
                            href={`/admin/kegiatan/${ev.id}`}
                            className="font-semibold text-navy-950 hover:underline"
                          >
                            {ev.title}
                          </Link>
                          <Badge
                            tone={
                              ev.status === "published"
                                ? "success"
                                : ev.status === "draft"
                                  ? "warning"
                                  : "neutral"
                            }
                          >
                            {STATUS_LABEL[ev.status]}
                          </Badge>
                          {ev.registration_mode === "internal" ? (
                            <Link
                              href={`/admin/kegiatan/${ev.id}/formulir`}
                              className="inline-flex items-center gap-0.5 font-medium text-navy-600 hover:text-navy-950"
                              title="Buka pengaturan formulir kegiatan"
                            >
                              Formulir
                              <IconArrowUpRight className="size-3" />
                            </Link>
                          ) : null}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Form Terapkan Cepat ke Kegiatan */}
                <div className="rounded-2xl border border-navy-200/80 bg-ivory-50/80 p-4 lg:col-span-5">
                  <label
                    htmlFor={`pilih-kegiatan-${design.id}`}
                    className="block text-xs font-bold tracking-wider text-navy-800 uppercase"
                  >
                    Terapkan Langsung ke Kegiatan
                  </label>
                  {events.length === 0 ? (
                    <p className="mt-1.5 text-xs text-navy-500">
                      Belum ada kegiatan. Buat kegiatan terlebih dahulu di menu Kegiatan.
                    </p>
                  ) : (
                    <div className="mt-2 flex flex-col gap-2 sm:flex-row">
                      <select
                        id={`pilih-kegiatan-${design.id}`}
                        value={selectedEventId}
                        onChange={(e) =>
                          setSelectedEventByDesign((prev) => ({
                            ...prev,
                            [design.id]: e.target.value,
                          }))
                        }
                        className="min-h-10 min-w-0 flex-1 rounded-full border border-navy-200 bg-white px-3.5 text-xs font-medium text-navy-950 focus:border-navy-950 focus:ring-2 focus:ring-gold-200 focus:outline-none"
                      >
                        {events.map((ev) => {
                          const currentDesign = normalizeTicketDesign(ev.ticket_design);
                          const sudahPakai = currentDesign === design.id;
                          return (
                            <option key={ev.id} value={ev.id}>
                              {ev.title} ({STATUS_LABEL[ev.status]}
                              {sudahPakai ? " - Sedang dipakai" : ""})
                            </option>
                          );
                        })}
                      </select>
                      <Button
                        type="button"
                        size="sm"
                        disabled={pending || !selectedEventId}
                        onClick={() => handleApplyDesign(design.id)}
                        className="shrink-0"
                      >
                        <IconCheck className="size-3.5" />
                        Gunakan Desain Ini
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {/* Catatan Panduan Penambahan Desain Kustom Baru */}
      <div className="rounded-2xl border border-navy-200/80 bg-white p-5 sm:p-6">
        <h3 className="text-base font-bold text-navy-950">
          Cara Kerja Penyimpanan Desain Tiket Kustom
        </h3>
        <p className="mt-1 text-sm leading-relaxed text-navy-600">
          Setiap kali Anda meminta pembuatan desain E-Tiket baru untuk acara mendatang (seperti Paskah,
          Retreat, Ibadah Padang, atau Natal tahun berikutnya), desain baru tersebut akan ditambahkan ke
          registri kode tanpa menghapus desain yang sudah ada. Anda juga dapat memilih desain tiket
          kapan saja melalui menu <strong>Kegiatan &rarr; Edit Kegiatan &rarr; Pilih Desain Tiket</strong>{" "}
          maupun di <strong>Tab Formulir &rarr; Pengaturan E-Tiket</strong>.
        </p>
      </div>

      {/* Modal Layar Penuh Pratinjau Tiket */}
      {zoomDesign ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Pratinjau penuh ${zoomDesign.design.name}`}
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setZoomDesign(null);
            }
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/75 p-4 backdrop-blur-sm"
        >
          <div className="relative max-h-[94vh] w-full max-w-6xl overflow-y-auto rounded-3xl bg-ivory-100 p-5 shadow-2xl sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-navy-200/80 pb-4">
              <div>
                <h3 className="text-lg font-bold text-navy-950">{zoomDesign.design.name}</h3>
                <p className="text-xs text-navy-600">
                  Pratinjau resolusi penuh 1800 x 1012 piksel (
                  {zoomDesign.mode === "group" ? "Mode Rombongan 6 Peserta" : "Mode Individu"})
                </p>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={`/admin/desain-tiket/preview?design=${encodeURIComponent(zoomDesign.design.id)}&mode=${zoomDesign.mode}&download=1&v=16`}
                  download
                  className="pressable inline-flex min-h-9 items-center gap-1.5 rounded-full bg-navy-950 px-4 py-1.5 text-xs font-semibold text-white hover:bg-navy-800"
                >
                  <IconTicket className="size-3.5" />
                  Unduh PNG
                </a>
                <button
                  type="button"
                  onClick={() => setZoomDesign(null)}
                  className="rounded-full p-2 text-navy-500 hover:bg-white hover:text-navy-950"
                >
                  <span className="sr-only">Tutup pratinjau</span>
                  <IconClose className="size-5" />
                </button>
              </div>
            </div>

            <div className="mt-5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`/admin/desain-tiket/preview?design=${encodeURIComponent(zoomDesign.design.id)}&mode=${zoomDesign.mode}&v=16`}
                alt={zoomDesign.design.name}
                width={1800}
                height={1012}
                className="block h-auto w-full rounded-xl drop-shadow-xl"
              />
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

