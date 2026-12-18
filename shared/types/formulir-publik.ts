// File: shared/types/formulir-publik.ts

import type { EventRow } from "#shared/types/db";
import type {
  Answers,
  CollectiveSubmissionData,
  CollectiveTicketMode,
  FormDefinition,
  FormSettings,
} from "#shared/types/forms";
import type { KartuETiketBenefit, KartuETiketParticipant } from "#shared/types/tiket";
import type {
  FormRegistrationType,
  FormSubmissionMode,
  SchoolQuotaOption,
} from "#shared/utils/forms/school-quota";
import type { WhatsappInvite } from "#shared/utils/forms/whatsapp";
import type { RegistrationLabel, RegistrationState } from "#shared/utils/status";

export type BerkasLama = {
  id: string;
  name: string;
  size: number;
};

export type FormTicketPayload = {
  ticketCode: string;
  ticketDesign?: string | null;
  attendeeName: string;
  attendeeEmail?: string | null;
  attendeePhone?: string | null;
  attendeeOrg?: string | null;
  representativeName?: string | null;
  representativePhone?: string | null;
  participantCount?: number;
  participants?: KartuETiketParticipant[];
  qrDataUrl: string;
  benefits: KartuETiketBenefit[];
  eventTitle: string;
  eventSummary?: string | null;
  eventDate?: string | null;
  startAt?: string | null;
  endAt?: string | null;
  eventLocation?: string | null;
  bannerUrl?: string | null;
  ticketImageUrl?: string | null;
  ticketDownloadUrl?: string | null;
};

export type PublicFormSubmitResult =
  | {
      ok: true;
      message: string;
      editPath: string | null;
      emailQueued: boolean;
      ticket?: FormTicketPayload | null;
      tickets?: FormTicketPayload[];
      publicTicketUrl?: string | null;
      whatsappInvite?: WhatsappInvite | null;
    }
  | {
      ok: false;
      message: string;
      errors?: Record<string, string>;
      reload?: boolean;
    };

export type KirimFn = (formData: FormData) => Promise<PublicFormSubmitResult>;

export type PublicFormPayloadSettings = Pick<
  FormSettings,
  | "quota"
  | "collectEmail"
  | "allowEdit"
  | "consentText"
  | "ticketEnabled"
  | "ticketDesign"
  | "collectiveEnabled"
  | "registrationType"
  | "collectiveTicketMode"
  | "collectiveMaxParticipants"
  | "schoolQuotaEnabled"
>;

export type PublicFormResponse = {
  event: EventRow;
  isInternal: boolean;
  open: boolean;
  registrationState: RegistrationState;
  registrationLabel: RegistrationLabel;
  form: {
    id: string;
    version: number;
    quota: number | null;
    responseCount: number;
    collectEmail: boolean;
    consentText: string | null;
    collectiveEnabled: boolean;
    registrationType: FormRegistrationType;
    collectiveTicketMode: CollectiveTicketMode;
    collectiveMaxParticipants: number;
    schoolQuotaEnabled: boolean;
    schoolQuotaEnforced: boolean;
    schools: SchoolQuotaOption[];
  } | null;
  settings: PublicFormPayloadSettings | null;
  definition: FormDefinition | null;
  intro: string | null;
  token: string | null;
};

export type PublicEditFormResponse = {
  event: EventRow;
  canEdit: boolean;
  form: {
    id: string;
    version: number;
    collectEmail: boolean;
    consentText: string | null;
    allowEdit: boolean;
    collectiveEnabled: boolean;
    registrationType: FormRegistrationType;
    collectiveTicketMode: CollectiveTicketMode;
    collectiveMaxParticipants: number;
    schoolQuotaEnabled: boolean;
    schoolQuotaEnforced: boolean;
    schools: SchoolQuotaOption[];
  };
  settings: PublicFormPayloadSettings | null;
  definition: FormDefinition | null;
  token: string | null;
  response: {
    email: string;
    answers: Answers;
    collective: CollectiveSubmissionData | null;
    schoolId: string | null;
    submissionMode: FormSubmissionMode;
    files: Record<string, BerkasLama[]>;
  } | null;
  tickets: FormTicketPayload[];
};
