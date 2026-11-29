// File: server/routes/sitemap.xml.get.ts

import { defineEventHandler, setResponseHeader, setResponseStatus } from "h3";

import { getPublishedEventSlugs, getPublishedNewsSlugs } from "~~/server/utils/data/public";
import { getSiteUrl } from "~~/server/utils/env";

interface SitemapEntry {
  url: string;
  lastModified?: string;
  changeFrequency: "daily" | "weekly" | "monthly" | "yearly";
  priority: number;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function toIsoDate(raw: string | null | undefined): string | undefined {
  if (!raw) return undefined;
  const date = new Date(raw);
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
}

export default defineEventHandler(async (event) => {
  const base = getSiteUrl();

  const staticEntries: SitemapEntry[] = [
    { url: `${base}/`, changeFrequency: "daily", priority: 1 },
    { url: `${base}/kegiatan`, changeFrequency: "daily", priority: 0.9 },
    { url: `${base}/jadwal`, changeFrequency: "daily", priority: 0.8 },
    { url: `${base}/dokumentasi`, changeFrequency: "weekly", priority: 0.6 },
    { url: `${base}/berita`, changeFrequency: "weekly", priority: 0.7 },
    { url: `${base}/tentang`, changeFrequency: "monthly", priority: 0.5 },
    { url: `${base}/kontak`, changeFrequency: "monthly", priority: 0.5 },
    { url: `${base}/privasi`, changeFrequency: "yearly", priority: 0.2 },
  ];

  const [events, news] = await Promise.all([
    getPublishedEventSlugs(),
    getPublishedNewsSlugs(),
  ]);

  const eventEntries: SitemapEntry[] = events.map((item) => ({
    url: `${base}/kegiatan/${encodeURIComponent(item.slug)}`,
    lastModified: toIsoDate(item.updated_at),
    changeFrequency: "weekly",
    priority: 0.8,
  }));

  const newsEntries: SitemapEntry[] = news.map((item) => ({
    url: `${base}/berita/${encodeURIComponent(item.slug)}`,
    lastModified: toIsoDate(item.updated_at),
    changeFrequency: "monthly",
    priority: 0.6,
  }));

  const entries = [...staticEntries, ...eventEntries, ...newsEntries];

  const urlsXml = entries
    .map((entry) => {
      const lines = [
        "  <url>",
        `    <loc>${escapeXml(entry.url)}</loc>`,
      ];
      if (entry.lastModified) {
        lines.push(`    <lastmod>${escapeXml(entry.lastModified)}</lastmod>`);
      }
      lines.push(`    <changefreq>${entry.changeFrequency}</changefreq>`);
      lines.push(`    <priority>${entry.priority}</priority>`);
      lines.push("  </url>");
      return lines.join("\n");
    })
    .join("\n");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urlsXml}\n</urlset>\n`;

  setResponseStatus(event, 200);
  setResponseHeader(event, "Content-Type", "application/xml; charset=utf-8");
  return xml;
});
