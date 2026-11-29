// File: shared/types/tiket.ts

import type { TicketDesignId } from "#shared/utils/tickets/designs";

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
  id?: string;
};

export type AksiUnduhTiketParticipant = KartuETiketParticipant;
export type AksiUnduhTiketBenefit = KartuETiketBenefit;

export type AksiUnduhTiketProps = {
  ticketCode: string;
  attendeeName: string;
  attendeeEmail?: string | null;
  attendeePhone?: string | null;
  attendeeOrg?: string | null;
  representativeName?: string | null;
  representativePhone?: string | null;
  participantCount?: number;
  participants?: AksiUnduhTiketParticipant[];
  eventTitle: string;
  eventSummary?: string | null;
  eventDate?: string | null;
  startAt?: string | null;
  endAt?: string | null;
  eventLocation?: string | null;
  bannerUrl?: string | null;
  ticketDownloadUrl?: string | null;
  qrDataUrl: string;
  benefits?: AksiUnduhTiketBenefit[];
  checkinStatus?: "unattended" | "attended";
  ticketDesign?: TicketDesignId | string | null;
};

export type PublicTicketPayload = {
  id: string;
  ticketCode: string;
  ticketDesign: TicketDesignId | string;
  attendeeName: string;
  attendeeEmail: string | null;
  attendeePhone: string | null;
  attendeeOrg: string | null;
  representativeName: string | null;
  representativePhone: string | null;
  participantCount: number;
  participants: KartuETiketParticipant[];
  benefits: Array<{
    key: string;
    name: string;
    totalQty: number;
    claimedQty: number;
    status: "unclaimed" | "claimed";
  }>;
  checkinStatus: "unattended" | "attended";
  qrDataUrl: string;
  ticketImageUrl: string;
  ticketDownloadUrl: string;
};

export type PublicTicketResponse = {
  event: {
    id: string;
    title: string;
    slug: string;
    summary: string | null;
    startAt: string | null;
    endAt: string | null;
    eventDate: string | null;
    location: string | null;
    contactInfo: string | null;
    bannerUrl: string | null;
    ticketDesign: TicketDesignId | string;
  };
  tickets: PublicTicketPayload[];
};
