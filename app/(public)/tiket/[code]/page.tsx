// File: app/(public)/tiket/[code]/page.tsx

import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { PageHeader } from "@/components/site/PageHeader";
import { AksiUnduhTiket } from "@/components/tiket/AksiUnduhTiket";
import { KartuETiket } from "@/components/tiket/KartuETiket";
import { ButtonLink } from "@/components/ui/Button";
import { IconArrowLeft } from "@/components/ui/Icons";
import { getFormByEventId, readDefinition } from "@/lib/data/forms";
import { queryOne } from "@/lib/db";
import { ensureExtendedFormTicketSchema } from "@/lib/db/ensure-collective-schema";
import type { EventRow, FormResponseRow } from "@/lib/db/types";
import { formatRentangKegiatan, formatTanggal } from "@/lib/format/date";
import type { FormDefinition, StoredAnswers } from "@/lib/forms/types";
import {
  getTicketByCode,
  getTicketsByResponseId,
  resolveAttendeeOrg,
  resolveAttendeePhone,
} from "@/lib/tickets/data";
import { generateQrDataUrl } from "@/lib/tickets/qr";
import {
  buildPublicTicketPngUrl,
  verifyResponseGroupSignature,
  verifyTicketSignature,
} from "@/lib/tickets/ticket-code";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "E-Tiket Resmi Kegiatan",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

type SearchParamsMap = Record<string, string | string[] | undefined>;

export default async function HalamanTiketPublik({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>;
  searchParams: Promise<SearchParamsMap>;
}) {
  const [{ code }, sp] = await Promise.all([params, searchParams]);
  const sig = typeof sp.sig === "string" ? sp.sig : "";

  if (!verifyTicketSignature(code, sig)) {
    notFound();
  }

  await ensureExtendedFormTicketSchema();

  const primaryTicket = await getTicketByCode(code);
  if (!primaryTicket) {
    notFound();
  }

  const [event, formRow, respRow] = await Promise.all([
    queryOne<EventRow>("SELECT * FROM events WHERE id = ?", [primaryTicket.event_id]),
    getFormByEventId(primaryTicket.event_id),
    queryOne<FormResponseRow>("SELECT * FROM form_responses WHERE id = ?", [
      primaryTicket.response_id,
    ]),
  ]);

  if (!event) {
    notFound();
  }

  const definition: FormDefinition =
    (formRow ? readDefinition(formRow.definition) : null) ?? { schemaVersion: 1, sections: [] };

  let answers: StoredAnswers = {};
  if (respRow?.answers) {
    try {
      answers = JSON.parse(respRow.answers) as StoredAnswers;
    } catch {
      answers = {};
    }
  }

  const fallbackPhone = resolveAttendeePhone(answers, definition);
  const eventDate =
    formatRentangKegiatan(event.start_at, event.end_at) ?? formatTanggal(event.start_at);

  const showAllGroup =
    sp.all === "1" &&
    typeof sp.rsig === "string" &&
    verifyResponseGroupSignature(primaryTicket.response_id, sp.rsig);

  const rawList = showAllGroup
    ? await getTicketsByResponseId(primaryTicket.response_id)
    : [primaryTicket];
  const tickets = rawList.length > 0 ? rawList : [primaryTicket];

  const qrUrls = await Promise.all(tickets.map((t) => generateQrDataUrl(t.ticket_code)));

  return (
    <>
      <PageHeader
        eyebrow="E-Tiket Resmi Terverifikasi"
        title={event.title}
        description="Simpan gambar PNG beresolusi penuh atau tunjukkan halaman ini kepada panitia saat registrasi ulang di lokasi kegiatan."
        breadcrumb={[
          { href: "/", label: "Beranda" },
          { href: "/kegiatan", label: "Kegiatan" },
          { href: `/kegiatan/${event.slug}`, label: event.title },
          { label: "E-Tiket" },
        ]}
      />

      <div className="mx-auto max-w-4xl space-y-10 px-4 py-10 sm:px-6 sm:py-12">
        {tickets.length > 1 ? (
          <div className="mx-auto max-w-3xl rounded-2xl border border-navy-200 bg-ivory-50 px-5 py-3.5 text-sm text-navy-800">
            Menampilkan <strong className="font-bold text-navy-950">{tickets.length} E-Tiket</strong>{" "}
            yang terdaftar pada kiriman rombongan ini. Anda dapat mengunduh masing-masing tiket sebagai gambar PNG.
          </div>
        ) : null}

        <div className="space-y-12">
          {tickets.map((t, index) => {
            const qrDataUrl = qrUrls[index] ?? "";
            const ticketImageUrl = buildPublicTicketPngUrl("", t.ticket_code, {
              design: event.ticket_design,
            });
            const ticketDownloadUrl = buildPublicTicketPngUrl("", t.ticket_code, {
              download: true,
              design: event.ticket_design,
            });
            const effectivePhone = t.representative_phone ?? fallbackPhone;
            const attendeeOrg = resolveAttendeeOrg(answers, definition, t.attendee_name);
            const mappedParticipants = (t.participants ?? []).map((p) => ({
              name: p.participant_name,
              note: p.participant_note,
              checkinStatus: p.checkin_status,
            }));
            const mappedBenefits = t.benefits.map((b) => ({
              key: b.benefit_key,
              name: b.benefit_name,
              totalQty: Math.max(1, Number(b.total_qty ?? 1)),
              claimedQty: Math.max(0, Number(b.claimed_qty ?? 0)),
              status: b.status,
            }));

            return (
              <section key={t.id} className="space-y-2">
                {tickets.length > 1 ? (
                  <p className="mx-auto max-w-3xl text-xs font-bold tracking-wider text-navy-600 uppercase">
                    Tiket {index + 1} dari {tickets.length}: {t.attendee_name}
                  </p>
                ) : null}
                <KartuETiket
                  id={`e-tiket-card-${t.ticket_code}`}
                  ticketCode={t.ticket_code}
                  ticketDesign={event.ticket_design}
                  attendeeName={t.attendee_name}
                  attendeeEmail={t.attendee_email}
                  attendeePhone={effectivePhone}
                  attendeeOrg={attendeeOrg}
                  representativeName={t.representative_name}
                  representativePhone={t.representative_phone}
                  participantCount={Math.max(1, Number(t.participant_count ?? 1))}
                  participants={mappedParticipants}
                  eventTitle={event.title}
                  eventSummary={event.summary}
                  eventDate={eventDate}
                  startAt={event.start_at}
                  endAt={event.end_at}
                  eventLocation={event.location}
                  contactInfo={event.contact_info}
                  bannerUrl={event.cover_image_url}
                  ticketImageUrl={ticketImageUrl}
                  qrDataUrl={qrDataUrl}
                  benefits={mappedBenefits}
                  checkinStatus={t.checkin_status}
                  aksiTambahan={
                    <AksiUnduhTiket
                      ticketCode={t.ticket_code}
                      ticketDesign={event.ticket_design}
                      attendeeName={t.attendee_name}
                      attendeeEmail={t.attendee_email}
                      attendeePhone={effectivePhone}
                      attendeeOrg={attendeeOrg}
                      representativeName={t.representative_name}
                      representativePhone={t.representative_phone}
                      participantCount={Math.max(1, Number(t.participant_count ?? 1))}
                      participants={mappedParticipants}
                      eventTitle={event.title}
                      eventSummary={event.summary}
                      eventDate={eventDate}
                      startAt={event.start_at}
                      endAt={event.end_at}
                      eventLocation={event.location}
                      bannerUrl={event.cover_image_url}
                      ticketDownloadUrl={ticketDownloadUrl}
                      qrDataUrl={qrDataUrl}
                      benefits={mappedBenefits}
                      checkinStatus={t.checkin_status}
                    />
                  }
                />
              </section>
            );
          })}
        </div>

        <div className="flex justify-center pt-2 print:hidden">
          <ButtonLink href={`/kegiatan/${event.slug}`} variant="secondary">
            <IconArrowLeft className="size-4" />
            Lihat Halaman Kegiatan
          </ButtonLink>
        </div>
      </div>
    </>
  );
}

