// File: shared/types/admin.ts

import type {
  AdminUser,
  AnnouncementRow,
  EventRow,
  EventWithForm,
  MediaItemRow,
  NewsPostRow,
  SiteSettings,
} from "#shared/types/db";
import type { InternalFormSummary } from "#shared/utils/status";

/** Bentuk hasil seragam dari endpoint mutasi admin dan formulir. */
export type AdminActionResult =
  | { ok: true; message: string; id?: string }
  | { ok: false; message: string; fieldErrors?: Record<string, string[]> };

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

export type AdminUsersListResponse = {
  admins: AdminUser[];
  currentAdminId: string;
};
