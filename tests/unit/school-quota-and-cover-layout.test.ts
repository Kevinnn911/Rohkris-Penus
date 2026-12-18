// File: tests/unit/school-quota-and-cover-layout.test.ts

import { describe, expect, it } from "vitest";

import { FORM_SCHEMA_VERSION, type FormDefinition, type StoredAnswers } from "#shared/types/forms";
import {
  DEFAULT_COVER_LAYOUT,
  coverImageStyle,
  parseCoverImageLayout,
  serializeCoverImageLayout,
} from "#shared/utils/cover-layout";
import {
  DEFAULT_FORM_SETTINGS,
  formSettingsSchema,
} from "#shared/utils/forms/definition-schema";
import {
  SCHOOL_DEFAULT_QUOTA,
  areAllSchoolsFull,
  computeSchoolOptions,
  isSchoolQuotaEnforced,
  parseSchoolQuotasConfig,
  readSchoolFromAnswers,
  resolveRegistrationType,
  validateSchoolSelection,
} from "#shared/utils/forms/school-quota";
import {
  canEditResponse,
  getRegistrationState,
  type EventRegistrationInput,
} from "#shared/utils/status";
import { eventFormSchema, newsFormSchema } from "#shared/utils/validation";
import { buildCsv, csvColumns } from "~~/server/utils/forms/csv";
import { resolveAttendeeOrg } from "~~/server/utils/tickets/ticket-code";

const SAMPLE_DEF: FormDefinition = {
  schemaVersion: FORM_SCHEMA_VERSION,
  sections: [
    {
      id: "sec_1",
      title: "",
      items: [{ id: "q_nama", kind: "short_text", title: "Nama Lengkap", required: true }],
    },
  ],
};

describe("school-quota pure helpers", () => {
  it("resolves registrationType with backward compatibility for legacy collective_enabled", () => {
    expect(resolveRegistrationType(undefined, false)).toBe("individual");
    expect(resolveRegistrationType(undefined, true)).toBe("collective");
    expect(resolveRegistrationType("individual", false)).toBe("individual");
    expect(resolveRegistrationType("collective", true)).toBe("collective");
    expect(resolveRegistrationType("both", true)).toBe("both");
  });

  it("enforces per-school quota for individual and both modes, but not collective-only mode", () => {
    expect(isSchoolQuotaEnforced("individual", true)).toBe(true);
    expect(isSchoolQuotaEnforced("both", true)).toBe(true);
    expect(isSchoolQuotaEnforced("collective", true)).toBe(false);
    expect(isSchoolQuotaEnforced("individual", false)).toBe(false);
    expect(isSchoolQuotaEnforced("both", false)).toBe(false);
  });

  it("parses school quota JSON safely, supports unlimited (null) quota, and deduplicates IDs", () => {
    const raw = JSON.stringify([
      { id: "sch_mw", name: "  SMA MW  ", quota: 5 },
      { id: "sch_penus", name: "SMK Plus Pelita Nusantara", quota: null },
      { id: "sch_mw", name: "Duplikat ID", quota: 3 },
      { id: "", name: "Invalid", quota: 2 },
    ]);
    const parsed = parseSchoolQuotasConfig(raw);
    expect(parsed).toEqual([
      { id: "sch_mw", name: "SMA MW", quota: 5 },
      { id: "sch_penus", name: "SMK Plus Pelita Nusantara", quota: null },
    ]);
    expect(SCHOOL_DEFAULT_QUOTA).toBe(5);
  });

  it("computes remaining quotas accurately and detects when all finite schools are full", () => {
    const schools = [
      { id: "sch_a", name: "SMA A", quota: 5 },
      { id: "sch_b", name: "SMA B", quota: 2 },
    ];
    const usage = new Map<string, number>([
      ["sch_a", 3],
      ["sch_b", 2],
    ]);

    const options = computeSchoolOptions(schools, usage, true);
    expect(options).toEqual([
      { id: "sch_a", name: "SMA A", quota: 5, used: 3, remaining: 2 },
      { id: "sch_b", name: "SMA B", quota: 2, used: 2, remaining: 0 },
    ]);
    expect(areAllSchoolsFull(schools, usage, true)).toBe(false);

    const fullUsage = new Map<string, number>([
      ["sch_a", 5],
      ["sch_b", 2],
    ]);
    expect(areAllSchoolsFull(schools, fullUsage, true)).toBe(true);
    // Collective-only mode does not enforce per-school quota
    expect(areAllSchoolsFull(schools, fullUsage, false)).toBe(false);

    // If any school has unlimited quota (null), event is not full
    const withUnlimited = [...schools, { id: "sch_host", name: "SMK Penus", quota: null }];
    expect(areAllSchoolsFull(withUnlimited, fullUsage, true)).toBe(false);
  });

  it("validates school selection and reads _school from stored answers", () => {
    const schools = [{ id: "sch_mw", name: "SMA MW", quota: 5 }];
    expect(validateSchoolSelection("", schools).ok).toBe(false);
    expect(validateSchoolSelection("sch_unknown", schools).ok).toBe(false);
    expect(validateSchoolSelection("sch_mw", schools)).toEqual({
      ok: true,
      school: { id: "sch_mw", name: "SMA MW", quota: 5 },
    });

    const answers: StoredAnswers = {
      q_nama: "Budi",
      _school: { id: "sch_mw", name: "SMA MW" },
    };
    expect(readSchoolFromAnswers(answers)).toEqual({ id: "sch_mw", name: "SMA MW" });
  });
});

describe("formSettingsSchema & registration status with school quotas", () => {
  it("validates 3 registration modes and school quota configurations", () => {
    const valid = formSettingsSchema.safeParse({
      ...DEFAULT_FORM_SETTINGS,
      registrationType: "both",
      collectiveEnabled: true,
      collectiveMaxParticipants: 5,
      schoolQuotaEnabled: true,
      schoolQuotasConfig: [
        { id: "sch_1", name: "SMA MW", quota: 5 },
        { id: "sch_2", name: "SMK Penus", quota: null },
      ],
    });
    expect(valid.success).toBe(true);

    const emptySchools = formSettingsSchema.safeParse({
      ...DEFAULT_FORM_SETTINGS,
      schoolQuotaEnabled: true,
      schoolQuotasConfig: [],
    });
    expect(emptySchools.success).toBe(false);

    const dupSchools = formSettingsSchema.safeParse({
      ...DEFAULT_FORM_SETTINGS,
      schoolQuotaEnabled: true,
      schoolQuotasConfig: [
        { id: "sch_1", name: "SMA MW", quota: 5 },
        { id: "sch_2", name: "sma mw", quota: 3 },
      ],
    });
    expect(dupSchools.success).toBe(false);
  });

  it("marks event as kuota_penuh when schoolsFull is true while still allowing edits", () => {
    const baseEvent: EventRegistrationInput = {
      status: "published",
      registration_status: "open",
      registration_mode: "internal",
      registration_url: null,
      registration_open_at: null,
      registration_close_at: null,
      start_at: "2027-01-15T08:00:00.000Z",
      end_at: "2027-01-15T12:00:00.000Z",
      form: {
        questionCount: 2,
        quota: null,
        responseCount: 10,
        collectiveEnabled: false,
        schoolsFull: true,
      },
    };
    const now = new Date("2026-12-18T10:00:00.000Z");
    expect(getRegistrationState(baseEvent, now)).toBe("kuota_penuh");
    expect(canEditResponse(baseEvent, now)).toBe(true);
  });
});

describe("CSV export & E-Ticket org resolution with _school", () => {
  it("exports Asal Sekolah column and excludes internal _school key from question columns", () => {
    const responses = [
      {
        submittedAt: "2026-12-18T10:00:00.000Z",
        editedAt: null,
        email: "budi@example.com",
        participantCount: 1,
        answers: {
          q_nama: "Budi Santoso",
          _school: { id: "sch_mw", name: "SMA MW" },
        } as StoredAnswers,
      },
    ];
    const cols = csvColumns(SAMPLE_DEF, responses);
    expect(cols.map((c) => c.id)).toEqual(["q_nama"]);

    const csv = buildCsv(SAMPLE_DEF, responses, { includeEmail: true });
    expect(csv).toContain("Asal Sekolah");
    expect(csv).toContain("SMA MW");
  });

  it("resolves E-Ticket attendeeOrg from selected school and combines with optional repOrg", () => {
    const individualAnswers: StoredAnswers = {
      q_nama: "Budi",
      _school: { id: "sch_mw", name: "SMA MW" },
    };
    expect(resolveAttendeeOrg(individualAnswers, SAMPLE_DEF)).toBe("SMA MW");

    const collectiveAnswers: StoredAnswers = {
      _school: { id: "sch_mw", name: "SMA MW" },
      _collective: {
        repName: "Ani",
        repPhone: "081234567890",
        repOrg: "XI IPA 2",
        repIncluded: true,
        participants: [{ name: "Ani" }],
      },
    };
    expect(resolveAttendeeOrg(collectiveAnswers, SAMPLE_DEF, "Ani")).toBe("SMA MW - XI IPA 2");
  });
});

describe("cover-layout helpers & event/news validation", () => {
  it("normalizes null/invalid layouts to default and clamps coordinates and zoom", () => {
    expect(parseCoverImageLayout(null)).toEqual(DEFAULT_COVER_LAYOUT);
    expect(parseCoverImageLayout("invalid-json")).toEqual(DEFAULT_COVER_LAYOUT);
    expect(
      parseCoverImageLayout({ fit: "contain", posX: -20, posY: 180, zoom: 350 }),
    ).toEqual({
      fit: "contain",
      posX: 0,
      posY: 100,
      zoom: 200,
    });
  });

  it("serializes default layout as null and custom layout as compact JSON", () => {
    expect(serializeCoverImageLayout(DEFAULT_COVER_LAYOUT)).toBeNull();
    const custom = serializeCoverImageLayout({ fit: "contain", posX: 50, posY: 50, zoom: 100 });
    expect(custom).toBe('{"fit":"contain","posX":50,"posY":50,"zoom":100}');
  });

  it("builds CSS inline style for cover focus/zoom and leaves contain uncropped", () => {
    expect(coverImageStyle({ fit: "cover", posX: 50, posY: 15, zoom: 125 })).toEqual({
      objectPosition: "50% 15%",
      transform: "scale(1.25)",
      transformOrigin: "50% 15%",
    });
    expect(coverImageStyle({ fit: "cover", posX: 50, posY: 50, zoom: 100 })).toEqual({
      objectPosition: "50% 50%",
    });
    expect(coverImageStyle({ fit: "contain", posX: 20, posY: 80, zoom: 150 })).toEqual({});
  });

  it("validates cover_image_layout in eventFormSchema and newsFormSchema", () => {
    const ev = eventFormSchema.safeParse({
      title: "Natal Rohkris 2026",
      slug: "natal-rohkris-2026",
      category: "Natal",
      summary: "",
      description: "",
      cover_image_url: "/uploads/2026/12/natal.jpg",
      cover_image_layout: { fit: "contain", posX: 50, posY: 50, zoom: 100 },
      start_at: "",
      end_at: "",
      location: "",
      event_mode: "offline",
      registration_url: "",
      registration_open_at: "",
      registration_close_at: "",
      registration_status: "not_open",
      registration_mode: "internal",
      ticket_design: "natal",
      cost_info: "",
      dress_code: "",
      participant_rules: "",
      contact_info: "",
      resource_url: "",
      is_featured: false,
      status: "draft",
    });
    expect(ev.success).toBe(true);
    if (ev.success) {
      expect(ev.data.cover_image_layout).toBe('{"fit":"contain","posX":50,"posY":50,"zoom":100}');
    }

    const news = newsFormSchema.safeParse({
      title: "Recap Natal 2026",
      slug: "recap-natal-2026",
      excerpt: "",
      body: "",
      cover_image_url: "/uploads/2026/12/recap.jpg",
      cover_image_layout: { fit: "cover", posX: 50, posY: 20, zoom: 115 },
      event_id: "",
      status: "draft",
    });
    expect(news.success).toBe(true);
    if (news.success) {
      expect(news.data.cover_image_layout).toBe('{"fit":"cover","posX":50,"posY":20,"zoom":115}');
    }
  });
});
