// File: components/tiket/KartuETiket.tsx

import type { ReactNode } from "react";

import { cn } from "@/lib/cn";
import { normalizeTicketDesign, type TicketDesignId } from "@/lib/tickets/designs";
import { extractTicketDateParts, generateBarcodeBars } from "@/lib/tickets/visual";

export type KartuETiketParticipant = {
  name: string;
  note?: string | null;
  checkinStatus?: "unattended" | "attended";
};

export type KartuETiketBenefit = {
  key: string;
  name: string;
  totalQty?: number;
  claimedQty?: number;
  status?: "unclaimed" | "claimed";
};

export type KartuETiketProps = {
  ticketCode: string;
  attendeeName: string;
  attendeeEmail?: string | null;
  attendeePhone?: string | null;
  attendeeOrg?: string | null;
  representativeName?: string | null;
  representativePhone?: string | null;
  participantCount?: number;
  participants?: KartuETiketParticipant[];
  eventTitle: string;
  eventSummary?: string | null;
  eventDate?: string | null;
  startAt?: string | null;
  endAt?: string | null;
  eventLocation?: string | null;
  contactInfo?: string | null;
  bannerUrl?: string | null;
  ticketImageUrl?: string | null;
  qrDataUrl: string;
  benefits?: KartuETiketBenefit[];
  checkinStatus?: "unattended" | "attended";
  ticketDesign?: TicketDesignId | string | null;
  aksiTambahan?: ReactNode;
  id?: string;
};

/**
 * Ilustrasi vektor pop-editorial bergaris hitam tegas (fallback ketika kegiatan
 * tidak mengunggah poster khusus), terinspirasi dari tiket fisik festival modern
 * dengan palet aksen kuning khas Rohkris (#f6f06a).
 */
function PopEditorialStripSvg({ orientation }: { orientation: "vertical" | "horizontal" }) {
  if (orientation === "horizontal") {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 600 120"
        preserveAspectRatio="xMidYMid slice"
        className="size-full"
      >
        <rect width="600" height="120" fill="#c4b5fd" />
        <circle cx="88" cy="78" r="52" fill="#fb923c" stroke="#0d0d0f" strokeWidth="3.5" />
        <circle cx="195" cy="48" r="44" fill="#4ade80" stroke="#0d0d0f" strokeWidth="3.5" />
        <rect
          x="252"
          y="26"
          width="110"
          height="84"
          rx="14"
          transform="rotate(-12 307 68)"
          fill="#ffffff"
          stroke="#0d0d0f"
          strokeWidth="3.5"
        />
        <g transform="rotate(-12 307 68)">
          <rect x="266" y="26" width="12" height="50" fill="#0d0d0f" />
          <rect x="290" y="26" width="12" height="50" fill="#0d0d0f" />
          <rect x="322" y="26" width="12" height="50" fill="#0d0d0f" />
          <rect x="342" y="26" width="10" height="50" fill="#0d0d0f" />
        </g>
        <circle cx="426" cy="84" r="50" fill="#7dd3fc" stroke="#0d0d0f" strokeWidth="3.5" />
        <polygon
          points="495,18 510,48 544,44 522,68 546,94 512,92 498,118 482,90 450,94 472,68 452,42 484,48"
          fill="#f6f06a"
          stroke="#0d0d0f"
          strokeWidth="3.5"
          strokeLinejoin="round"
        />
        <circle cx="568" cy="36" r="28" fill="#f472b6" stroke="#0d0d0f" strokeWidth="3.5" />
      </svg>
    );
  }

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 180 420"
      preserveAspectRatio="xMidYMid slice"
      className="size-full"
    >
      <rect width="180" height="420" fill="#c4b5fd" />
      <circle cx="136" cy="54" r="52" fill="#7dd3fc" stroke="#0d0d0f" strokeWidth="3.2" />
      <polygon
        points="92,68 106,98 138,92 118,118 140,144 106,142 94,172 78,142 46,146 68,118 48,92 80,98"
        fill="#f6f06a"
        stroke="#0d0d0f"
        strokeWidth="3.2"
        strokeLinejoin="round"
      />
      <circle cx="138" cy="196" r="56" fill="#4ade80" stroke="#0d0d0f" strokeWidth="3.2" />
      <g transform="rotate(24 114 268)">
        <rect
          x="56"
          y="236"
          width="118"
          height="64"
          rx="10"
          fill="#ffffff"
          stroke="#0d0d0f"
          strokeWidth="3.2"
        />
        <rect x="70" y="236" width="11" height="38" fill="#0d0d0f" />
        <rect x="90" y="236" width="11" height="38" fill="#0d0d0f" />
        <rect x="118" y="236" width="11" height="38" fill="#0d0d0f" />
        <rect x="138" y="236" width="11" height="38" fill="#0d0d0f" />
      </g>
      <circle cx="78" cy="336" r="54" fill="#fb923c" stroke="#0d0d0f" strokeWidth="3.2" />
      <circle cx="148" cy="382" r="46" fill="#f472b6" stroke="#0d0d0f" strokeWidth="3.2" />
      <circle cx="118" cy="212" r="16" fill="#ffffff" stroke="#0d0d0f" strokeWidth="3.2" />
      <path
        d="M118 202v20M108 212h20"
        stroke="#0d0d0f"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

/**
 * Barcode 1D standar ISO/IEC 15417 Code-128B pada stub tiket fisik.
 */
function StubBarcodeSvg({ code }: { code: string }) {
  const segments = generateBarcodeBars(code);
  const totalUnits = segments.reduce((acc, s) => acc + s.weight, 0);

  let cursor = 0;
  const rects: Array<{ x: number; w: number }> = [];
  for (const seg of segments) {
    if (seg.dark) {
      rects.push({ x: cursor, w: seg.weight });
    }
    cursor += seg.weight;
  }

  return (
    <svg
      aria-hidden="true"
      viewBox={`0 0 ${totalUnits} 44`}
      preserveAspectRatio="none"
      shapeRendering="crispEdges"
      className="h-11 w-full bg-white"
    >
      <rect x={0} y={0} width={totalUnits} height={44} fill="#ffffff" />
      {rects.map((r, idx) => (
        <rect key={idx} x={r.x} y={0} width={r.w} height={44} fill="#0d0d0f" />
      ))}
    </svg>
  );
}

function formatCouponChipLabel(benefit: KartuETiketBenefit): string {
  const total = Math.max(1, benefit.totalQty ?? 1);
  const claimed = Math.max(0, benefit.claimedQty ?? 0);
  if (total <= 1) return benefit.name;
  if (benefit.status === "claimed" || claimed >= total) {
    return `${total}x ${benefit.name}`;
  }
  if (claimed > 0) {
    return `${total - claimed}/${total} ${benefit.name}`;
  }
  return `${total}x ${benefit.name}`;
}

export function KartuETiket({
  ticketCode,
  attendeeName,
  attendeeEmail,
  attendeePhone,
  attendeeOrg,
  representativeName,
  representativePhone,
  participantCount,
  participants = [],
  eventTitle,
  eventDate,
  startAt,
  endAt,
  eventLocation,
  contactInfo,
  bannerUrl,
  ticketImageUrl,
  qrDataUrl,
  benefits = [],
  checkinStatus,
  ticketDesign,
  aksiTambahan,
  id = "e-tiket-card",
}: KartuETiketProps) {
  const activeDesign = normalizeTicketDesign(ticketDesign);
  const isNatal = activeDesign === "natal";
  const cleanTicketImageUrl = ticketImageUrl?.trim() || null;
  if (cleanTicketImageUrl) {
    return (
      <div className="mx-auto w-full max-w-3xl">
        <article
          id={id}
          aria-label={`E-Tiket ${eventTitle} atas nama ${attendeeName}`}
          className="overflow-hidden rounded-[22px] bg-[#f3f3f1] shadow-lift [print-color-adjust:exact] [-webkit-print-color-adjust:exact]"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={cleanTicketImageUrl}
            alt={`E-Tiket ${eventTitle} atas nama ${attendeeName} (${ticketCode})`}
            className="block h-auto w-full select-none"
          />
          <span className="sr-only">
            Kode Tiket: {ticketCode}. Peserta: {attendeeName}. Kegiatan: {eventTitle}.
          </span>
        </article>

        {aksiTambahan ? <div className="mt-5 print:hidden">{aksiTambahan}</div> : null}
      </div>
    );
  }

  const dateParts = extractTicketDateParts(startAt, endAt, eventDate);
  const cleanBanner = bannerUrl?.trim() || null;
  const cleanContactInfo = contactInfo?.trim() || null;
  const cleanRepName = representativeName?.trim() || null;
  const cleanRepPhone = representativePhone?.trim() || attendeePhone?.trim() || null;
  const hasParticipantList = participants.length > 0;
  const effectiveCount = Math.max(
    1,
    participantCount ?? (hasParticipantList ? participants.length : 1),
  );
  const isGroupTicket = hasParticipantList || effectiveCount > 1;
  const isSeparateMemberTicket =
    cleanRepName !== null &&
    !isGroupTicket &&
    cleanRepName.toLowerCase() !== attendeeName.trim().toLowerCase();

  const orgOrContact =
    attendeeOrg?.trim() || cleanRepPhone || attendeeEmail?.trim() || "Peserta Terdaftar";
  const lokasiTampil = eventLocation?.trim() || "SMK Plus Pelita Nusantara";
  const sudahHadir = checkinStatus === "attended";
  const attendedMemberCount = participants.filter((p) => p.checkinStatus === "attended").length;

  const badgeText = isGroupTicket
    ? `E-Tiket Rombongan (${effectiveCount} Peserta)`
    : "E-Tiket Resmi";

  return (
    <div className="mx-auto w-full max-w-3xl">
      <article
        id={id}
        aria-label={`E-Tiket ${eventTitle} atas nama ${attendeeName}`}
        className={cn(
          "relative grid overflow-hidden rounded-[26px] border-2 shadow-lift md:grid-cols-[1fr_256px] [print-color-adjust:exact] [-webkit-print-color-adjust:exact]",
          isNatal
            ? "border-[#113e32] bg-[#f4efe4] text-[#102a22]"
            : "border-navy-950 bg-white text-navy-950",
        )}
      >
        {/* BAGIAN UTAMA TIKET (KIRI DI DESKTOP, ATAS DI MOBILE) */}
        <div
          className={cn(
            "relative flex min-h-[296px] flex-col justify-between overflow-hidden",
            isNatal ? "bg-[#f4efe4]" : "bg-white",
          )}
        >
          {/* Strip Visual Pop-Editorial / Poster (Desktop: Sisi Kanan Bagian Utama) */}
          {!isNatal ? (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 right-0 hidden w-[138px] overflow-hidden select-none md:block"
            >
              {cleanBanner ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={cleanBanner}
                  alt=""
                  className="size-full object-cover object-center"
                />
              ) : (
                <PopEditorialStripSvg orientation="vertical" />
              )}
              {/* Tepi Awan Organik Putih Bergaris Hitam Tegas (Kiri Strip) */}
              <svg
                viewBox="0 0 64 420"
                preserveAspectRatio="none"
                className="absolute inset-y-0 -left-px h-full w-14"
              >
                <path
                  d="M0,0 L26,0 C48,18 46,56 22,72 C52,86 56,134 26,154 C58,172 58,224 24,244 C54,262 56,312 24,332 C52,350 48,396 22,420 L0,420 Z"
                  fill="#ffffff"
                />
                <path
                  d="M26,0 C48,18 46,56 22,72 C52,86 56,134 26,154 C58,172 58,224 24,244 C54,262 56,312 24,332 C52,350 48,396 22,420"
                  fill="none"
                  stroke="#0d0d0f"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
          ) : null}

          {/* Konten Tipografi Utama */}
          <div
            className={cn(
              "relative z-10 flex flex-1 flex-col justify-between p-5 sm:p-7",
              !isNatal && "md:pr-[148px]",
            )}
          >
            <div>
              {/* Baris Atas: Judul Besar Kiri + Info Perwakilan/Peserta & Lokasi Kanan */}
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <div className="flex items-center gap-2.5">
                    {isNatal ? (
                      <>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src="/tickets/logo-smk-pnb-clean.png"
                          alt="Logo SMK Plus Pelita Nusantara"
                          className="size-10 shrink-0 object-contain"
                        />
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src="/tickets/logo-rohkris-clean.png"
                          alt="Logo Rohkris SMK Plus Pelita Nusantara"
                          className="size-10 shrink-0 object-contain"
                        />
                      </>
                    ) : null}
                    <span
                      className={cn(
                        "inline-block text-[10px] tracking-[0.16em] uppercase",
                        isNatal
                          ? "font-bold text-[#6f1415]"
                          : "rounded-full border-[1.5px] border-navy-950 bg-gold-300 px-3 py-0.5 font-bold text-navy-950",
                      )}
                    >
                      {isNatal
                        ? `ROHKRIS SMK PLUS PELITA NUSANTARA | ${badgeText}`
                        : badgeText}
                    </span>
                  </div>
                  <h2
                    className={cn(
                      "mt-2.5 max-w-[16ch] text-2xl leading-[1.08] sm:text-[31px] [overflow-wrap:anywhere]",
                      isNatal
                        ? "font-serif font-bold tracking-tight text-[#0b221b]"
                        : "font-black tracking-display uppercase text-navy-950",
                    )}
                  >
                    {eventTitle}
                  </h2>
                </div>

                <div className="shrink-0 space-y-0.5 text-xs leading-snug text-navy-800 sm:max-w-[208px] sm:text-right">
                  {isGroupTicket || cleanRepName ? (
                    <>
                      <p className="text-[10px] font-bold tracking-wider text-navy-500 uppercase">
                        {isSeparateMemberTicket ? "Nama Peserta" : "Perwakilan Pendaftar"}
                      </p>
                      <p className="font-extrabold text-navy-950 [overflow-wrap:anywhere]">
                        {isSeparateMemberTicket ? attendeeName : cleanRepName || attendeeName}
                      </p>
                      {isSeparateMemberTicket && cleanRepName ? (
                        <p className="text-[11px] font-semibold text-navy-700 [overflow-wrap:anywhere]">
                          Perwakilan: {cleanRepName}
                        </p>
                      ) : null}
                      {cleanRepPhone ? (
                        <p className="font-mono text-[11px] font-semibold text-navy-700 [overflow-wrap:anywhere]">
                          WA: {cleanRepPhone}
                        </p>
                      ) : (
                        <p className="text-[11px] font-medium text-navy-600 [overflow-wrap:anywhere]">
                          {orgOrContact}
                        </p>
                      )}
                      {attendeeOrg?.trim() && cleanRepPhone ? (
                        <p className="text-[11px] font-medium text-navy-600 [overflow-wrap:anywhere]">
                          {attendeeOrg.trim()}
                        </p>
                      ) : null}
                    </>
                  ) : (
                    <>
                      <p className="font-extrabold text-navy-950 [overflow-wrap:anywhere]">
                        {attendeeName}
                      </p>
                      <p className="text-[11px] font-medium text-navy-600 [overflow-wrap:anywhere]">
                        {orgOrContact}
                      </p>
                    </>
                  )}
                  <p className="pt-0.5 text-[11px] font-semibold text-navy-800 [overflow-wrap:anywhere]">
                    {lokasiTampil}
                  </p>
                </div>
              </div>

              {/* Kotak Daftar Anggota Peserta (Hanya muncul bila Mode Perwakilan Rombongan aktif) */}
              {hasParticipantList ? (
                <div className="mt-5 rounded-2xl border-[1.5px] border-navy-950 bg-ivory-50 px-3.5 py-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-navy-200 pb-1.5">
                    <span className="text-[10px] font-extrabold tracking-[0.12em] text-navy-700 uppercase">
                      Daftar Peserta ({participants.length} Orang)
                    </span>
                    {attendedMemberCount > 0 ? (
                      <span className="text-[10px] font-bold text-sage-800 tabular-nums">
                        Hadir {attendedMemberCount}/{participants.length}
                      </span>
                    ) : null}
                  </div>
                  <ol className="mt-2 grid gap-x-4 gap-y-1 sm:grid-cols-2">
                    {participants.map((member, idx) => (
                      <li
                        key={`${member.name}-${idx}`}
                        className="flex items-baseline justify-between gap-2 text-xs leading-snug text-navy-950"
                      >
                        <span className="min-w-0 [overflow-wrap:anywhere]">
                          <span className="mr-1 font-mono text-[11px] font-bold text-navy-500 tabular-nums">
                            {idx + 1}.
                          </span>
                          <span className="font-bold">{member.name}</span>
                          {member.note ? (
                            <span className="ml-1 text-[11px] font-medium text-navy-600">
                              ({member.note})
                            </span>
                          ) : null}
                        </span>
                        {member.checkinStatus === "attended" ? (
                          <span className="shrink-0 rounded bg-sage-100 px-1.5 py-0.5 text-[9px] font-extrabold tracking-wider text-sage-800 uppercase">
                            Hadir
                          </span>
                        ) : null}
                      </li>
                    ))}
                  </ol>
                </div>
              ) : null}
            </div>

            {/* Baris Bawah: Tahun & Tanggal + Kupon & Domain Resmi */}
            <div className="mt-6 flex flex-wrap items-end justify-between gap-4 pt-2">
              <div>
                {isNatal ? (
                  <>
                    <p className="text-[11px] font-bold tracking-wider text-[#1e3f33] uppercase">
                      Tanggal &amp; Waktu
                    </p>
                    <p className="mt-1 text-base font-extrabold text-[#0b221b] sm:text-lg">
                      {dateParts.fullDateLabel}
                    </p>
                    <p className="mt-0.5 text-xs font-bold text-[#1e3f33]">
                      {dateParts.consistentTimeLabel}
                    </p>
                  </>
                ) : (
                  <>
                    <p className="text-xs font-extrabold tracking-tight text-navy-950 tabular-nums">
                      {dateParts.year}
                    </p>
                    <div className="mt-0.5 flex flex-col text-[40px] font-black leading-[0.86] tracking-[-0.05em] text-navy-950 tabular-nums sm:text-[48px]">
                      {dateParts.bigDates.map((d, idx) => (
                        <span key={idx}>{d}</span>
                      ))}
                    </div>
                    <p className="mt-1.5 text-[11px] font-bold tracking-wider text-navy-600 uppercase">
                      {dateParts.timeLabel}
                    </p>
                  </>
                )}
              </div>

              <div className="flex flex-col items-start gap-2 sm:items-end">
                {benefits.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5 sm:justify-end">
                    {benefits.map((b) => {
                      const total = Math.max(1, b.totalQty ?? 1);
                      const claimed = Math.max(0, b.claimedQty ?? 0);
                      const fullyClaimed = b.status === "claimed" || claimed >= total;
                      return (
                        <span
                          key={b.key}
                          className={cn(
                            "inline-flex items-center px-2.5 py-0.5 text-[11px] tabular-nums transition-colors",
                            isNatal ? "rounded-xl" : "rounded-full",
                            fullyClaimed
                              ? "border border-navy-300 bg-navy-50 font-semibold text-navy-500 line-through"
                              : isNatal
                                ? "border border-[#1e3f33] bg-white font-semibold text-[#0b221b]"
                                : "border-[1.5px] border-navy-950 bg-gold-300 font-extrabold text-navy-950",
                          )}
                        >
                          {formatCouponChipLabel(b)}
                        </span>
                      );
                    })}
                  </div>
                ) : null}
                {isNatal ? (
                  <p className="font-mono text-xs font-extrabold tracking-wide text-[#0b221b]">
                    ID TIKET: {ticketCode}
                  </p>
                ) : null}
                {cleanContactInfo ? (
                  <p className="text-[11px] font-semibold text-[#1e3f33]">
                    Kontak Panitia: {cleanContactInfo}
                  </p>
                ) : null}
                {isNatal ? (
                  <div className="pt-1 text-center sm:text-right">
                    <p className="text-[11px] font-semibold text-[#1e3f33]">Hormat kami,</p>
                    <p className="mt-1 font-serif text-base italic text-[#0b221b]">
                      Benedicta Aurellia
                    </p>
                    <p className="mt-0.5 border-b border-[#1e3f33]/40 pb-0.5 text-xs font-bold text-[#0b221b]">
                      Benedicta Aurellia Ferdian
                    </p>
                    <p className="mt-0.5 text-[10px] font-semibold tracking-wide text-[#1e3f33]">
                      Ketua Pelaksana
                    </p>
                  </div>
                ) : null}
                {!isNatal ? (
                  <p className="text-xs font-extrabold tracking-tight text-navy-950">
                    rohkrissmkpluspnb.biz.id
                  </p>
                ) : null}
              </div>
            </div>
          </div>

          {/* Strip Visual Horizontal Khusus Layar Ponsel Sempit (< md) */}
          {!isNatal ? (
            <div
              aria-hidden="true"
              className="relative h-20 w-full overflow-hidden select-none md:hidden"
            >
              {cleanBanner ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={cleanBanner}
                  alt=""
                  className="size-full object-cover object-center"
                />
              ) : (
                <PopEditorialStripSvg orientation="horizontal" />
              )}
              <svg
                viewBox="0 0 600 36"
                preserveAspectRatio="none"
                className="absolute inset-x-0 -top-px h-7 w-full"
              >
                <path
                  d="M0,0 L600,0 L600,14 C560,34 500,32 468,12 C432,34 366,34 330,12 C292,34 226,34 190,12 C152,34 86,32 52,14 C28,28 10,24 0,16 Z"
                  fill="#ffffff"
                />
                <path
                  d="M600,14 C560,34 500,32 468,12 C432,34 366,34 330,12 C292,34 226,34 190,12 C152,34 86,32 52,14 C28,28 10,24 0,16"
                  fill="none"
                  stroke="#0d0d0f"
                  strokeWidth="3"
                  strokeLinecap="round"
                />
              </svg>
            </div>
          ) : null}
        </div>

        {/* STUB SOBEKAN KANAN (QR CODE + METADATA KOMPAK + BARCODE 1D CODE-128B) */}
        <div
          className={cn(
            "relative flex flex-col justify-between border-t-[2.5px] border-dashed p-5 md:border-t-0 md:border-l-[2.5px]",
            isNatal
              ? "border-[#c7a456] bg-[#6f1415] text-[#fcf9f2]"
              : "border-navy-950 bg-white text-navy-950",
          )}
        >
          {/* Lekukan Punch Notch Setengah Lingkaran pada Garis Sobekan */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -top-3 -left-3 hidden size-6 rounded-full border-2 border-navy-950 bg-ivory-100 md:block print:hidden"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-3 -left-3 hidden size-6 rounded-full border-2 border-navy-950 bg-ivory-100 md:block print:hidden"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -top-3 -left-3 size-6 rounded-full border-2 border-navy-950 bg-ivory-100 md:hidden print:hidden"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -top-3 -right-3 size-6 rounded-full border-2 border-navy-950 bg-ivory-100 md:hidden print:hidden"
          />

          {/* QR Code Tajam Bersudut Melengkung di Atas Stub */}
          <div className="flex flex-col items-center">
            <div
              className={cn(
                "rounded-3xl bg-white p-2.5",
                !isNatal && "border-[1.5px] border-navy-950",
              )}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={qrDataUrl}
                alt={`QR Code Tiket ${ticketCode}`}
                className="size-40 object-contain md:size-44"
              />
            </div>
            {isNatal ? (
              <p className="mt-2 text-[10px] font-bold tracking-wider text-[#f5deb3] uppercase">
                Tunjukkan QR saat registrasi
              </p>
            ) : null}
          </div>

          {/* Ringkasan Stub Kompak */}
          <dl
            className={cn(
              "my-3.5 space-y-1 border-y py-2.5 text-[11px] leading-tight tabular-nums",
              isNatal ? "border-[#b91c1c]" : "border-navy-200",
            )}
          >
            <div className="flex items-baseline justify-between gap-2">
              <dt
                className={cn(
                  "font-semibold tracking-wider uppercase",
                  isNatal ? "text-[#f5deb3]" : "text-navy-500",
                )}
              >
                Tanggal
              </dt>
              <dd
                className={cn(
                  "text-right font-bold",
                  isNatal ? "text-[#ffffff]" : "text-navy-950",
                )}
              >
                {isNatal ? dateParts.longDateOnlyLabel : dateParts.shortDateLabel}
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-2">
              <dt
                className={cn(
                  "font-semibold tracking-wider uppercase",
                  isNatal ? "text-[#f5deb3]" : "text-navy-500",
                )}
              >
                Waktu
              </dt>
              <dd
                className={cn(
                  "text-right font-bold",
                  isNatal ? "text-[#ffffff]" : "text-navy-950",
                )}
              >
                {isNatal ? dateParts.consistentTimeLabel : dateParts.timeLabel}
              </dd>
            </div>
            {isGroupTicket ? (
              <div className="flex items-baseline justify-between gap-2">
                <dt
                  className={cn(
                    "font-semibold tracking-wider uppercase",
                    isNatal ? "text-[#f5deb3]" : "text-navy-500",
                  )}
                >
                  Peserta
                </dt>
                <dd
                  className={cn(
                    "text-right font-extrabold",
                    isNatal ? "text-[#ffffff]" : "text-navy-950",
                  )}
                >
                  {effectiveCount} Orang
                </dd>
              </div>
            ) : null}
            <div className="flex items-baseline justify-between gap-2">
              <dt
                className={cn(
                  "font-semibold tracking-wider uppercase",
                  isNatal ? "text-[#f5deb3]" : "text-navy-500",
                )}
              >
                Status
              </dt>
              <dd
                className={cn(
                  "text-right font-extrabold uppercase",
                  isNatal
                    ? sudahHadir
                      ? "text-[#bbf7d0]"
                      : "text-[#ffffff]"
                    : sudahHadir
                      ? "text-sage-700"
                      : "text-navy-950",
                )}
              >
                {sudahHadir ? "Sudah Hadir" : "Terdaftar"}
              </dd>
            </div>
          </dl>

          {/* Barcode 1D Code-128B + Kode Tiket Monospasi */}
          <div>
            <StubBarcodeSvg code={ticketCode} />
            <div className="mt-1.5 flex items-center justify-between gap-2">
              <span
                className={cn(
                  "font-mono text-[11px] font-extrabold tracking-wider",
                  isNatal ? "text-[#ffffff]" : "text-navy-950",
                )}
              >
                {ticketCode}
              </span>
              <span
                className={cn(
                  "text-[9px] font-bold tracking-[0.14em] uppercase",
                  isNatal ? "text-[#f5deb3]" : "text-navy-500",
                )}
              >
                {isNatal ? "ID Tiket" : "Control"}
              </span>
            </div>
          </div>
        </div>
      </article>

      {aksiTambahan ? <div className="mt-5 print:hidden">{aksiTambahan}</div> : null}
    </div>
  );
}
