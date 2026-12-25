// File: shared/types/admin.ts

import type {
  AdminRole,
  AdminUser,
  AnnouncementRow,
  EventRow,
  EventWithForm,
  FormEmailStatus,
  MediaItemRow,
  NewsPostRow,
  SiteSettings,
  TicketWithBenefits,
} from "#shared/types/db";
import type { FormDefinition, FormSettings, StoredAnswers } from "#shared/types/forms";
import type { SchoolResponseSummary } from "#shared/utils/forms/school-quota";
import type { QuestionSummary } from "#shared/utils/forms/summary";
import type { InternalFormSummary } from "#shared/utils/status";

/** Bentuk hasil seragam dari endpoint mutasi admin dan formulir. */
export type AdminActionResult =
  | { ok: true; message: string; id?: string }
  | { ok: false; message: string; fieldErrors?: Record<string, string[]> };

export type AdminEventFormResponse = {
  event: EventRow;
  definition: FormDefinition | null;
  settings: FormSettings;
  revision: number;
  version: number;
  responseCount: number;
  lockedIds: string[];
  schoolUsage?: Record<string, number>;
  emailConfigured: boolean;
  modeInternal: boolean;
};

export type AdminFormSaveResult =
  | { ok: true; message: string; revision: number; version: number }
  | {
      ok: false;
      message: string;
      issues?: Array<{ message: string; path: Array<string | number> }>;
      conflict?: boolean;
    };

export type AdminEventResponseFile = {
  id: string;
  questionId: string;
  name: string;
  size: number;
  mime: string;
};

export type AdminEventResponseItem = {
  id: string;
  formVersion: number;
  participantCount: number;
  email: string | null;
  submittedAt: string;
  editedAt: string | null;
  editCount: number;
  emailStatus: FormEmailStatus;
  answers: StoredAnswers;
  files: AdminEventResponseFile[];
};

export type AdminEventResponsesResponse = {
  event: EventRow;
  hasForm: boolean;
  form: {
    id: string;
    quota: number | null;
    responseCount: number;
    collectiveEnabled: boolean;
  } | null;
  definition: FormDefinition | null;
  responses: AdminEventResponseItem[];
  versions: Record<string, FormDefinition>;
  summaries: QuestionSummary[];
  schoolSummaries?: SchoolResponseSummary[];
  total: number;
  totalPeserta: number;
};

export type AdminEventTicketsResponse = {
  event: EventRow;
  eventDate: string | null;
  hasForm: boolean;
  redemptionMode: "flexible" | "all_in_one";
  adminRole?: AdminRole;
  tickets: TicketWithBenefits[];
};

export type AdminDashboardSummary = {
  totalEvent: number;
  eventPublished: number;
  eventDraft: number;
  eventMendatang: number;
  totalBerita: number;
  beritaDraft: number;
  totalMedia: number;
  mediaDraft: number;
};

export type AdminDashboardResponse = {
  admin: AdminUser;
  summary: AdminDashboardSummary;
  recentEvents: EventWithForm[];
  recentNews: NewsPostRow[];
};

export type AdminEventsListResponse = {
  events: EventWithForm[];
};

export type AdminEventDetailResponse = {
  event: EventRow;
  formSummary: InternalFormSummary | null;
  responseCount: number | null;
};

export type AdminEventOption = {
  id: string;
  title: string;
};

export type AdminNewsListResponse = {
  news: NewsPostRow[];
  eventOptions: AdminEventOption[];
};

export type AdminNewsDetailResponse = {
  post: NewsPostRow;
  eventOptions: AdminEventOption[];
};

export type AdminMediaListResponse = {
  media: MediaItemRow[];
  eventOptions: AdminEventOption[];
};

export type AdminMediaDetailResponse = {
  media: MediaItemRow;
  eventOptions: AdminEventOption[];
};

export type AdminAnnouncementsListResponse = {
  announcements: AnnouncementRow[];
};

export type AdminAnnouncementDetailResponse = {
  announcement: AnnouncementRow;
};

export type AdminSettingsResponse = {
  settings: SiteSettings;
};

export type AdminMailConfigSource = "database" | "env" | "none";

export type AdminMailSettingsView = {
  source: AdminMailConfigSource;
  configured: boolean;
  hasDatabaseConfig: boolean;
  hasEnvFallback: boolean;
  canEncrypt: boolean;
  db: {
    mail_from: string;
    mail_transport: "smtp" | "sendmail";
    smtp_host: string;
    smtp_port: number;
    smtp_secure: boolean;
    smtp_user: string;
    has_password: boolean;
  };
  envSummary: {
    mail_from: string;
    mail_transport: "smtp" | "sendmail";
    smtp_host: string;
    smtp_port: number;
    smtp_secure: boolean;
    smtp_user: string;
  } | null;
};

export type AdminUsersListResponse = {
  admins: AdminUser[];
  currentAdminId: string;
};
