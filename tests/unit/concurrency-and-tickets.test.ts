// File: tests/unit/concurrency-and-tickets.test.ts

import { afterEach, describe, expect, it } from "vitest";

import { csvCell } from "~~/server/utils/forms/csv";
import {
  clearTicketPngCache,
  getOrRenderTicketPng,
  isTicketPngRateLimited,
  resetTicketPngRateBuckets,
} from "~~/server/utils/tickets/png-cache";
import { renderTicketPng, type RenderTicketPngInput } from "~~/server/utils/tickets/render-ticket-png";

const PNG_MAGIC = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

afterEach(() => {
  clearTicketPngCache();
  resetTicketPngRateBuckets();
});

function sampleTicketInput(overrides: Partial<RenderTicketPngInput> = {}): RenderTicketPngInput {
  return {
    ticketCode: "ROH-NATAL-7X9B2C",
    ticketDesign: "classic",
    attendeeName: "Yohanes Pratama",
    attendeeEmail: "yohanes@example.com",
    attendeePhone: "081234567890",
    attendeeOrg: "XI TKJ 2",
    eventTitle: "Perayaan Natal Rohkris SMK Penus",
    eventDate: "Sabtu, 19 Desember 2026",
    eventLocation: "Aula SMK Plus Pelita Nusantara",
    contactInfo: "0812-3456-7890",
    benefits: [
      { key: "snack", name: "Snack Box", claimed: false },
      { key: "souvenir", name: "Souvenir Natal", claimed: true },
    ],
    checkinStatus: "unattended",
    ...overrides,
  };
}

describe("PNG cache, coalescing, rate-limiting & renderer resilience", () => {
  it("coalesces concurrent PNG renders and serves subsequent hits from LRU cache", async () => {
    const input = sampleTicketInput();
    const [bufA, bufB] = await Promise.all([
      getOrRenderTicketPng(input, "v1"),
      getOrRenderTicketPng(input, "v1"),
    ]);

    expect(bufA.subarray(0, 8).equals(PNG_MAGIC)).toBe(true);
    expect(bufA).toBe(bufB);

    const bufC = await getOrRenderTicketPng(input, "v1");
    expect(bufC).toBe(bufA);
  });

  it("rate limits excessive PNG requests per IP within a 1-minute window", () => {
    const now = 1_700_000_000_000;
    const ip = "198.51.100.77";
    for (let i = 0; i < 120; i += 1) {
      expect(isTicketPngRateLimited(ip, now)).toBe(false);
    }
    expect(isTicketPngRateLimited(ip, now)).toBe(true);
    // Next minute window resets
    expect(isTicketPngRateLimited(ip, now + 61_000)).toBe(false);
  });

  it("renders classic & natal PNG safely with emoji, control chars, newlines, long unspaced words, and 6+ benefits", async () => {
    const trickyInput = sampleTicketInput({
      ticketDesign: "natal",
      attendeeName: "Budi\nSantoso\t\u0007\u2728SuperLongUnspacedSurnameWithoutSpacesAtAll1234567890",
      eventTitle: "Natal \u2728 Rohkris\r\nSuperLongEventTitleWithoutSpacesXXXXXXXXXXXXXXXX",
      eventLocation: "Gedung Serbaguna\nLantai 2",
      benefits: [
        { key: "b1", name: "Konsumsi", claimed: false },
        { key: "b2", name: "Souvenir", claimed: false },
        { key: "b3", name: "Lilin Natal", claimed: true },
        { key: "b4", name: "Voucher Foto", claimed: false },
        { key: "b5", name: "Goodie Bag", claimed: false },
        { key: "b6", name: "Doorprize", claimed: false },
      ],
    });

    const natalPng = await renderTicketPng(trickyInput);
    expect(natalPng.subarray(0, 8).equals(PNG_MAGIC)).toBe(true);
    expect(natalPng.byteLength).toBeGreaterThan(20_000);

    const classicPng = await renderTicketPng({ ...trickyInput, ticketDesign: "classic" });
    expect(classicPng.subarray(0, 8).equals(PNG_MAGIC)).toBe(true);
    expect(classicPng.byteLength).toBeGreaterThan(20_000);
  });

  it("neutralizes spreadsheet formula injection including leading spaces and pipe characters", () => {
    expect(csvCell("=SUM(A1:A5)")).toBe("'=SUM(A1:A5)");
    expect(csvCell(" =CMD|' /C calc'!A0")).toBe("' =CMD|' /C calc'!A0");
    expect(csvCell("\t+12345")).toBe("'\t+12345");
    expect(csvCell("|calc")).toBe("'|calc");
    expect(csvCell("-10+20")).toBe("'-10+20");
    expect(csvCell("@evil")).toBe("'@evil");
    expect(csvCell("Budi Santoso")).toBe("Budi Santoso");
  });
});
