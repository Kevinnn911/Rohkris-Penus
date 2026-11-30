// File: tests/unit/registration-ux.test.ts

import { describe, expect, it } from "vitest";

import { builderReducer, initialBuilderState } from "#shared/utils/forms/builder-reducer";
import { validateCollectivePayload } from "#shared/utils/forms/collective";
import { acceptAttribute } from "#shared/utils/forms/file-ui";
import {
  isValidEmail,
  isValidPhoneNumber,
  stripInvisiblePhoneChars,
} from "#shared/utils/forms/validate-answers";
import { toAbsoluteUrl } from "#shared/utils/url";

describe("Registration UX, WhatsApp copy-paste, and builder integrity", () => {
  it("accepts emails with accidental leading or trailing whitespace", () => {
    expect(isValidEmail(" siswa.penus@gmail.com ")).toBe(true);
    expect(isValidEmail("siswa@penus.sch.id")).toBe(true);
    expect(isValidEmail("bukan-email")).toBe(false);
  });

  it("strips WhatsApp BiDi/zero-width characters and validates phone numbers cleanly", () => {
    const pastedFromWhatsapp = "\u202A+62\u00A0812-3456-7890\u202C\u200B";
    expect(stripInvisiblePhoneChars(pastedFromWhatsapp)).toBe("+62 812-3456-7890");
    expect(isValidPhoneNumber(pastedFromWhatsapp)).toBe(true);

    const validated = validateCollectivePayload({
      repName: "Maria Clara",
      repPhone: pastedFromWhatsapp,
      repOrg: "XI RPL 1",
      repIncluded: true,
      participants: [{ name: "Maria Clara", note: "XI RPL 1" }],
    });

    expect(validated.ok).toBe(true);
    if (validated.ok) {
      expect(validated.data.repPhone).toBe("+62 812-3456-7890");
    }
  });

  it("emits both MIME types and file extensions in acceptAttribute for mobile WebView compatibility", () => {
    const accept = acceptAttribute(["image", "pdf"]);
    expect(accept).toContain("image/jpeg");
    expect(accept).toContain("image/png");
    expect(accept).toContain(".jpg");
    expect(accept).toContain("application/pdf");
    expect(accept).toContain(".pdf");
  });

  it("clears orphaned question ID references when a question is deleted in form builder", () => {
    const start = initialBuilderState(null, null);
    const firstQuestionId = start.definition.sections[0]?.items[0]?.id;
    expect(firstQuestionId).toBeTruthy();

    const withRefs = builderReducer(start, {
      type: "setSettings",
      patch: {
        ticketNameQuestionId: firstQuestionId ?? null,
        collectiveRepPhoneQuestionId: firstQuestionId ?? null,
        collectiveParticipantsQuestionId: firstQuestionId ?? null,
      },
    });

    expect(withRefs.settings.ticketNameQuestionId).toBe(firstQuestionId);

    const afterDelete = builderReducer(withRefs, {
      type: "removeItem",
      at: { section: 0, item: 0 },
    });

    expect(afterDelete.settings.ticketNameQuestionId).toBeNull();
    expect(afterDelete.settings.collectiveRepPhoneQuestionId).toBeNull();
    expect(afterDelete.settings.collectiveParticipantsQuestionId).toBeNull();
  });

  it("resolves relative image paths to absolute URLs for OpenGraph and WhatsApp previews", () => {
    expect(toAbsoluteUrl("https://rohkrissmkpluspnb.biz.id/", "/uploads/2026/natal.jpg")).toBe(
      "https://rohkrissmkpluspnb.biz.id/uploads/2026/natal.jpg",
    );
    expect(toAbsoluteUrl("https://rohkrissmkpluspnb.biz.id", "uploads/poster.png")).toBe(
      "https://rohkrissmkpluspnb.biz.id/uploads/poster.png",
    );
    expect(
      toAbsoluteUrl("https://rohkrissmkpluspnb.biz.id", "https://cdn.example.com/a.jpg"),
    ).toBe("https://cdn.example.com/a.jpg");
    expect(toAbsoluteUrl("https://rohkrissmkpluspnb.biz.id", "")).toBeNull();
  });
});
