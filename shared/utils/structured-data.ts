// File: shared/utils/structured-data.ts

import type { EventRow, NewsPostRow } from "#shared/types/db";

/**
 * Pembantu murni JSON-LD (Schema.org) untuk hasil pencarian kaya (Rich Results)
 * pada halaman detail kegiatan dan detail berita Rohkris.
 */

export function serializeJsonLd(payload: Record<string, unknown>): string {
  return JSON.stringify(payload).replace(/</g, "\\u003c");
}

function mapAttendanceMode(mode: EventRow["event_mode"]): string {
  if (mode === "online") return "https://schema.org/OnlineEventAttendanceMode";
  if (mode === "hybrid") return "https://schema.org/MixedEventAttendanceMode";
  return "https://schema.org/OfflineEventAttendanceMode";
}

function buildEventLocation(event: EventRow, canonicalUrl: string): Record<string, unknown> {
  if (event.event_mode === "online") {
    return {
      "@type": "VirtualLocation",
      url: canonicalUrl,
    };
  }
  return {
    "@type": "Place",
    name: event.location?.trim() || "SMK Plus Pelita Nusantara",
    address: {
      "@type": "PostalAddress",
      addressLocality: "Cibinong",
      addressRegion: "Jawa Barat",
      addressCountry: "ID",
    },
  };
}

export function buildEventJsonLd(params: {
  event: EventRow;
  siteUrl: string;
  description: string;
  imageUrl?: string | null;
}): Record<string, unknown> {
  const base = params.siteUrl.replace(/\/+$/, "");
  const canonicalUrl = `${base}/kegiatan/${encodeURIComponent(params.event.slug)}`;
  const schema: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Event",
    name: params.event.title,
    description: params.description,
    url: canonicalUrl,
    eventStatus:
      params.event.status === "cancelled"
        ? "https://schema.org/EventCancelled"
        : "https://schema.org/EventScheduled",
    eventAttendanceMode: mapAttendanceMode(params.event.event_mode),
    location: buildEventLocation(params.event, canonicalUrl),
    organizer: {
      "@type": "EducationalOrganization",
      "@id": `${base}/#organization`,
      name: "Rohkris SMK Penus",
      url: base,
    },
    inLanguage: "id-ID",
  };

  if (params.event.start_at) {
    schema.startDate = params.event.start_at;
  }
  if (params.event.end_at) {
    schema.endDate = params.event.end_at;
  }
  if (params.imageUrl) {
    schema.image = [params.imageUrl];
  }

  return schema;
}

export function buildNewsArticleJsonLd(params: {
  post: NewsPostRow;
  siteUrl: string;
  description: string;
  imageUrl?: string | null;
}): Record<string, unknown> {
  const base = params.siteUrl.replace(/\/+$/, "");
  const canonicalUrl = `${base}/berita/${encodeURIComponent(params.post.slug)}`;
  const schema: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "NewsArticle",
    headline: params.post.title,
    description: params.description,
    url: canonicalUrl,
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": canonicalUrl,
    },
    author: {
      "@type": "Organization",
      name: "Rohkris SMK Penus",
      url: base,
    },
    publisher: {
      "@type": "EducationalOrganization",
      "@id": `${base}/#organization`,
      name: "Rohkris SMK Penus",
      url: base,
    },
    inLanguage: "id-ID",
  };

  if (params.post.published_at) {
    schema.datePublished = params.post.published_at;
  }
  if (params.post.updated_at) {
    schema.dateModified = params.post.updated_at;
  }
  if (params.imageUrl) {
    schema.image = [params.imageUrl];
  }

  return schema;
}
