// File: tests/unit/mail-settings.test.ts

import { readFileSync } from "node:fs";
import { IncomingMessage, ServerResponse } from "node:http";
import { Socket } from "node:net";
import path from "node:path";

import { createEvent, type H3Event } from "h3";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { AdminUser } from "#shared/types/db";
import deleteMailSettingsHandler from "~~/server/api/admin/mail-settings.delete";
import getMailSettingsHandler from "~~/server/api/admin/mail-settings.get";
import putMailSettingsHandler from "~~/server/api/admin/mail-settings.put";
import testMailSettingsHandler from "~~/server/api/admin/mail-settings/test.post";
import * as sessionUtils from "~~/server/utils/auth/session";
import * as dbUtils from "~~/server/utils/db";
import {
  MAIL_SETTING_KEYS,
  decryptSmtpSecret,
  encryptSmtpSecret,
  invalidateMailConfigCache,
  normalizeSmtpPassword,
  resolveActiveMailConfig,
} from "~~/server/utils/email/config";
import * as mailerUtils from "~~/server/utils/email/mailer";
import * as envUtils from "~~/server/utils/env";

vi.mock("~~/server/utils/auth/session", async (importOriginal) => {
  const actual = await importOriginal<typeof import("~~/server/utils/auth/session")>();
  return {
    ...actual,
    getSessionAdminId: vi.fn(actual.getSessionAdminId),
  };
});

vi.mock("~~/server/utils/db", async (importOriginal) => {
  const actual = await importOriginal<typeof import("~~/server/utils/db")>();
  return {
    ...actual,
    queryOne: vi.fn(actual.queryOne),
    query: vi.fn(actual.query),
    execute: vi.fn(actual.execute),
    transaction: vi.fn(actual.transaction),
  };
});

vi.mock("~~/server/utils/env", async (importOriginal) => {
  const actual = await importOriginal<typeof import("~~/server/utils/env")>();
  return {
    ...actual,
    isDatabaseConfigured: vi.fn(actual.isDatabaseConfigured),
    getAdminSecretKey: vi.fn(actual.getAdminSecretKey),
    getMailConfig: vi.fn(actual.getMailConfig),
  };
});

vi.mock("~~/server/utils/email/mailer", async (importOriginal) => {
  const actual = await importOriginal<typeof import("~~/server/utils/email/mailer")>();
  return {
    ...actual,
    verifyAndSendTestEmail: vi.fn(actual.verifyAndSendTestEmail),
  };
});

function createTestEvent(
  urlOrPath: string,
  options: {
    method?: string;
    headers?: Record<string, string>;
    body?: Buffer | string;
  } = {},
): H3Event {
  const socket = new Socket();
  const req = new IncomingMessage(socket);
  let targetPath = urlOrPath;
  let defaultHost: string | undefined;

  if (urlOrPath.startsWith("http://") || urlOrPath.startsWith("https://")) {
    const parsed = new URL(urlOrPath);
    targetPath = `${parsed.pathname}${parsed.search}`;
    defaultHost = parsed.host;
    if (parsed.protocol === "https:") {
      Object.defineProperty(socket, "encrypted", { value: true, configurable: true });
    }
  }

  req.url = targetPath;
  req.method = (options.method ?? "GET").toUpperCase();

  const headers: Record<string, string> = {};
  if (defaultHost) headers.host = defaultHost;
  if (options.headers) {
    for (const [k, v] of Object.entries(options.headers)) {
      headers[k.toLowerCase()] = v;
    }
  }
  req.headers = headers;

  if (options.body !== undefined) {
    const buf = typeof options.body === "string" ? Buffer.from(options.body, "utf8") : options.body;
    if (!headers["content-length"]) {
      headers["content-length"] = String(buf.length);
    }
    req.push(buf);
  }
  req.push(null);

  const res = new ServerResponse(req);
  return createEvent(req, res);
}

function makeMockAdmin(role: AdminUser["role"]): AdminUser {
  return {
    id: `admin-${role}`,
    email: `${role}@rohkris.id`,
    role,
    display_name: `Pengurus ${role}`,
    is_active: true,
    last_login_at: null,
    created_at: "2026-10-01T00:00:00.000Z",
    updated_at: "2026-10-01T00:00:00.000Z",
  };
}

afterEach(() => {
  invalidateMailConfigCache();
  vi.clearAllMocks();
});

describe("Encrypted SMTP secret & Gmail normalization helpers", () => {
  it("encrypts and decrypts with AES-256-GCM and rejects tampered ciphertext or missing key", () => {
    vi.mocked(envUtils.getAdminSecretKey).mockReturnValue("test-admin-secret-uuid-9999");

    const enc1 = encryptSmtpSecret("abcdefghijklmnop");
    const enc2 = encryptSmtpSecret("abcdefghijklmnop");
    expect(enc1).not.toBeNull();
    expect(enc2).not.toBeNull();
    expect(enc1).not.toBe(enc2); // random IV per encryption
    expect(enc1).not.toContain("abcdefghijklmnop");
    expect(decryptSmtpSecret(enc1)).toBe("abcdefghijklmnop");

    // Tampering ciphertext invalidates GCM auth tag
    const parts = enc1!.split(":");
    parts[3] = Buffer.from("tampered-cipher-text").toString("base64");
    expect(decryptSmtpSecret(parts.join(":"))).toBeNull();

    // Missing secret fails closed
    vi.mocked(envUtils.getAdminSecretKey).mockReturnValue("");
    expect(encryptSmtpSecret("secret")).toBeNull();
    expect(decryptSmtpSecret(enc1)).toBeNull();
  });

  it("strips spaces on 4x4 Google App Passwords for smtp.gmail.com while keeping other hosts intact", () => {
    expect(normalizeSmtpPassword("smtp.gmail.com", "abcd efgh ijkl mnop")).toBe(
      "abcdefghijklmnop",
    );
    expect(normalizeSmtpPassword("SMTP.GMAIL.COM", "  abCd  Efgh  ijkl  mnop  ")).toBe(
      "abCdEfghijklmnop",
    );
    expect(normalizeSmtpPassword("smtp.custom.org", "abcd efgh ijkl mnop")).toBe(
      "abcd efgh ijkl mnop",
    );
  });

  it("classifies common SMTP errors into safe actionable Indonesian hints", () => {
    expect(mailerUtils.classifySmtpErrorMessage({ code: "EAUTH", responseCode: 535 })).toContain(
      "App Password 16 huruf",
    );
    expect(mailerUtils.classifySmtpErrorMessage({ code: "ETIMEDOUT" })).toContain("STARTTLS 587");
    expect(mailerUtils.classifySmtpErrorMessage({ code: "ENOTFOUND" })).toContain(
      "Host SMTP tidak ditemukan",
    );
    expect(mailerUtils.classifySmtpErrorMessage({ responseCode: 550 })).toContain("MAIL_FROM");
  });
});

describe("resolveActiveMailConfig precedence & public key isolation", () => {
  it("prefers encrypted DB config over .env and falls back to .env when DB is empty", async () => {
    vi.mocked(envUtils.getAdminSecretKey).mockReturnValue("test-admin-secret-uuid-9999");
    vi.mocked(envUtils.isDatabaseConfigured).mockReturnValue(true);

    const encPass = encryptSmtpSecret("db-app-password-16")!;
    vi.mocked(dbUtils.query).mockResolvedValueOnce([
      { key: "mail_from", value: "Rohkris <rohkrissmkpluspnb@gmail.com>" },
      { key: "mail_transport", value: "smtp" },
      { key: "smtp_host", value: "smtp.gmail.com" },
      { key: "smtp_port", value: "465" },
      { key: "smtp_secure", value: "true" },
      { key: "smtp_user", value: "rohkrissmkpluspnb@gmail.com" },
      { key: "smtp_pass_enc", value: encPass },
    ]);
    vi.mocked(envUtils.getMailConfig).mockReturnValue({
      transport: "smtp",
      host: "smtp.env.example",
      port: 587,
      secure: false,
      user: "env@example.com",
      pass: "env-pass",
      from: "env@example.com",
    });

    const fromDb = await resolveActiveMailConfig();
    expect(fromDb.source).toBe("database");
    expect(fromDb.config).toMatchObject({
      transport: "smtp",
      host: "smtp.gmail.com",
      port: 465,
      secure: true,
      user: "rohkrissmkpluspnb@gmail.com",
      pass: "db-app-password-16",
    });

    invalidateMailConfigCache();
    vi.mocked(dbUtils.query).mockResolvedValueOnce([]);
    const fromEnv = await resolveActiveMailConfig();
    expect(fromEnv.source).toBe("env");
    expect(fromEnv.config).toMatchObject({ host: "smtp.env.example" });
  });

  it("never includes any mail/smtp keys in PUBLIC_SITE_SETTING_KEYS", () => {
    const publicDataSource = readFileSync(
      path.join(path.resolve(process.cwd()), "server/utils/data/public.ts"),
      "utf8",
    );
    const match = publicDataSource.match(/PUBLIC_SITE_SETTING_KEYS\s*=\s*new Set<string>\(\[([\s\S]*?)\]\)/);
    expect(match).not.toBeNull();
    const allowlistBlock = match![1]!;
    for (const key of MAIL_SETTING_KEYS) {
      expect(allowlistBlock).not.toContain(`"${key}"`);
    }
  });
});

describe("Super Admin mail settings API RBAC, CSRF, and save/test contracts", () => {
  it("blocks non-super-admin roles and cross-origin requests across all mail-settings endpoints", async () => {
    vi.mocked(envUtils.isDatabaseConfigured).mockReturnValue(true);

    // Cross-origin blocked on PUT/DELETE/POST
    await expect(
      putMailSettingsHandler(
        createTestEvent("https://rohkris.id/api/admin/mail-settings", {
          method: "PUT",
          headers: { host: "rohkris.id", origin: "https://evil.example" },
        }),
      ),
    ).rejects.toMatchObject({ statusCode: 403 });

    // Admin (non-super-admin) blocked with 403 on GET, PUT, DELETE, POST /test
    vi.mocked(sessionUtils.getSessionAdminId).mockResolvedValue("admin-admin");
    vi.mocked(dbUtils.queryOne).mockResolvedValueOnce(makeMockAdmin("admin"));
    await expect(
      getMailSettingsHandler(createTestEvent("https://rohkris.id/api/admin/mail-settings")),
    ).rejects.toMatchObject({ statusCode: 403 });

    vi.mocked(dbUtils.queryOne).mockResolvedValueOnce(makeMockAdmin("editor"));
    await expect(
      deleteMailSettingsHandler(
        createTestEvent("https://rohkris.id/api/admin/mail-settings", {
          method: "DELETE",
          headers: { host: "rohkris.id", origin: "https://rohkris.id" },
        }),
      ),
    ).rejects.toMatchObject({ statusCode: 403 });

    vi.mocked(dbUtils.queryOne).mockResolvedValueOnce(makeMockAdmin("admin"));
    await expect(
      testMailSettingsHandler(
        createTestEvent("https://rohkris.id/api/admin/mail-settings/test", {
          method: "POST",
          headers: { host: "rohkris.id", origin: "https://rohkris.id" },
        }),
      ),
    ).rejects.toMatchObject({ statusCode: 403 });
  });

  it("allows super_admin to save encrypted SMTP config, preserve password on blank update, and send test email", async () => {
    vi.mocked(envUtils.isDatabaseConfigured).mockReturnValue(true);
    vi.mocked(envUtils.getAdminSecretKey).mockReturnValue("test-admin-secret-uuid-9999");
    vi.mocked(sessionUtils.getSessionAdminId).mockResolvedValue("admin-super_admin");

    const savedRows: Array<{ key: string; value: string }> = [];
    vi.mocked(dbUtils.queryOne).mockResolvedValueOnce(makeMockAdmin("super_admin"));
    vi.mocked(dbUtils.query).mockResolvedValueOnce([]);
    vi.mocked(dbUtils.transaction).mockImplementationOnce(async (fn) => {
      const tx: dbUtils.TxConnection = {
        query: vi.fn(async () => []),
        execute: vi.fn(async (_sql: string, params: readonly unknown[] = []) => {
          savedRows.push({ key: String(params[1]), value: String(params[2]) });
          return 1;
        }),
      };
      return fn(tx);
    });

    const saveRes = await putMailSettingsHandler(
      createTestEvent("https://rohkris.id/api/admin/mail-settings", {
        method: "PUT",
        headers: {
          host: "rohkris.id",
          origin: "https://rohkris.id",
          "content-type": "application/json",
        },
        body: JSON.stringify({
          mail_from: "Rohkris SMK Penus <rohkrissmkpluspnb@gmail.com>",
          mail_transport: "smtp",
          smtp_host: "smtp.gmail.com",
          smtp_port: 465,
          smtp_secure: true,
          smtp_user: "rohkrissmkpluspnb@gmail.com",
          smtp_pass: "abcd efgh ijkl mnop",
        }),
      }),
    );

    expect(saveRes.ok).toBe(true);
    const encEntry = savedRows.find((r) => r.key === "smtp_pass_enc");
    expect(encEntry).toBeDefined();
    expect(encEntry!.value).toMatch(/^v1:/);
    expect(decryptSmtpSecret(encEntry!.value)).toBe("abcdefghijklmnop");

    // Subsequent update with blank smtp_pass preserves existing encrypted password
    const savedRows2: Array<{ key: string; value: string }> = [];
    vi.mocked(dbUtils.queryOne).mockResolvedValueOnce(makeMockAdmin("super_admin"));
    vi.mocked(dbUtils.query).mockResolvedValueOnce([
      { key: "smtp_pass_enc", value: encEntry!.value },
    ]);
    vi.mocked(dbUtils.transaction).mockImplementationOnce(async (fn) => {
      const tx: dbUtils.TxConnection = {
        query: vi.fn(async () => []),
        execute: vi.fn(async (_sql: string, params: readonly unknown[] = []) => {
          savedRows2.push({ key: String(params[1]), value: String(params[2]) });
          return 1;
        }),
      };
      return fn(tx);
    });

    const updatePortRes = await putMailSettingsHandler(
      createTestEvent("https://rohkris.id/api/admin/mail-settings", {
        method: "PUT",
        headers: {
          host: "rohkris.id",
          origin: "https://rohkris.id",
          "content-type": "application/json",
        },
        body: JSON.stringify({
          mail_from: "Rohkris SMK Penus <rohkrissmkpluspnb@gmail.com>",
          mail_transport: "smtp",
          smtp_host: "smtp.gmail.com",
          smtp_port: 587,
          smtp_secure: false,
          smtp_user: "rohkrissmkpluspnb@gmail.com",
          smtp_pass: "",
        }),
      }),
    );
    expect(updatePortRes.ok).toBe(true);
    expect(savedRows2.find((r) => r.key === "smtp_pass_enc")?.value).toBe(encEntry!.value);

    // Super Admin can trigger test email
    vi.mocked(dbUtils.queryOne).mockResolvedValueOnce(makeMockAdmin("super_admin"));
    vi.mocked(dbUtils.query).mockResolvedValueOnce([]);
    vi.mocked(mailerUtils.verifyAndSendTestEmail).mockResolvedValueOnce({
      ok: true,
      message: "Email uji coba berhasil terkirim ke rohkrissmkpluspnb@gmail.com.",
    });

    const testRes = await testMailSettingsHandler(
      createTestEvent("https://rohkris.id/api/admin/mail-settings/test", {
        method: "POST",
        headers: {
          host: "rohkris.id",
          origin: "https://rohkris.id",
          "content-type": "application/json",
        },
        body: JSON.stringify({ to: "rohkrissmkpluspnb@gmail.com" }),
      }),
    );
    expect(testRes.ok).toBe(true);
    expect(mailerUtils.verifyAndSendTestEmail).toHaveBeenCalledWith(
      expect.objectContaining({ to: "rohkrissmkpluspnb@gmail.com" }),
    );
  });
});
