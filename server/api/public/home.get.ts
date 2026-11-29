// File: server/api/public/home.get.ts

import { defineEventHandler } from "h3";

import {
  getActiveAnnouncements,
  getFeaturedEvents,
  getPublishedMedia,
  getPublishedNews,
  getSiteSettings,
  getUpcomingEvents,
} from "~~/server/utils/data/public";
import { isDatabaseConfigured } from "~~/server/utils/env";

export default defineEventHandler(async () => {
  const configured = isDatabaseConfigured();

  const [featured, upcoming, media, news, announcements, settings] = await Promise.all([
    getFeaturedEvents(2),
    getUpcomingEvents(6),
    getPublishedMedia(6),
    getPublishedNews(3),
    getActiveAnnouncements(),
    getSiteSettings(),
  ]);

  return {
    configured,
    failed: featured.failed || upcoming.failed,
    featured: featured.data,
    upcoming: upcoming.data,
    media: media.data,
    news: news.data,
    announcements,
    settings,
  };
});
