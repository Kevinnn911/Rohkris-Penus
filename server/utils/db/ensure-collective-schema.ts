// File: server/utils/db/ensure-collective-schema.ts

import { execute, isDbError, newId, query } from "~~/server/utils/db";

let schemaEnsured: Promise<void> | null = null;

const ALLOW_EDIT_MIGRATION_KEY = "migration_allow_edit_default_off_v1";
const REGISTRATION_TYPE_SYNC_KEY = "migration_registration_type_sync_v1";

function isIgnorableSchemaError(err: unknown): boolean {
  if (!isDbError(err)) return false;
  return (
    err.code === "ER_DUP_FIELDNAME" ||
    err.code === "ER_DUP_KEYNAME" ||
    err.code === "ER_CANT_DROP_FIELD_OR_KEY"
  );
}

/**
 * Memeriksa via SELECT ke INFORMATION_SCHEMA apakah seluruh kolom dan tabel
 * baru sudah lengkap (misalnya diimpor manual lewat phpMyAdmin), sehingga akun
 * database yang hanya diberi hak SELECT/INSERT/UPDATE/DELETE tidak gagal akibat
 * penolakan hak ALTER/CREATE.
 */
async function isSchemaAlreadyComplete(): Promise<boolean> {
  try {
    const cols = await query<{ tbl: string; col: string }>(
      `SELECT TABLE_NAME AS tbl, COLUMN_NAME AS col
         FROM INFORMATION_SCHEMA.COLUMNS
        WHERE TABLE_SCHEMA = DATABASE()
          AND (
            (TABLE_NAME = 'event_forms' AND COLUMN_NAME IN ('whatsapp_enabled', 'collective_enabled', 'collective_participants_question_id', 'registration_type', 'school_quota_enabled', 'school_quotas_config'))
            OR (TABLE_NAME = 'form_responses' AND COLUMN_NAME IN ('participant_count', 'idempotency_key', 'school_id'))
            OR (TABLE_NAME = 'event_tickets' AND COLUMN_NAME IN ('representative_name', 'participant_count'))
            OR (TABLE_NAME = 'ticket_benefits' AND COLUMN_NAME IN ('total_qty', 'claimed_qty'))
            OR (TABLE_NAME = 'events' AND COLUMN_NAME IN ('ticket_design', 'cover_image_layout'))
            OR (TABLE_NAME = 'news_posts' AND COLUMN_NAME = 'cover_image_layout')
          )`,
    );
    if (cols.length < 16) return false;

    const tables = await query<{ tbl: string }>(
      `SELECT TABLE_NAME AS tbl
         FROM INFORMATION_SCHEMA.TABLES
        WHERE TABLE_SCHEMA = DATABASE()
          AND TABLE_NAME = 'ticket_participants'`,
    );
    if (tables.length < 1) return false;

    const uqIdx = await query<{ idx: string }>(
      `SELECT INDEX_NAME AS idx
         FROM INFORMATION_SCHEMA.STATISTICS
        WHERE TABLE_SCHEMA = DATABASE()
          AND TABLE_NAME = 'event_tickets'
          AND INDEX_NAME = 'event_tickets_response_uq'`,
    );
    return uqIdx.length === 0;
  } catch {
    return false;
  }
}

/**
 * Migrasi data satu kali untuk mematikan allow_edit (allow_edit = 0) pada seluruh
 * formulir kegiatan yang sudah ada, lalu menandai flag di site_settings agar saklar
 * ON/OFF yang diubah Admin di kemudian hari tidak pernah ditimpa ulang.
 */
async function ensureAllowEditDefaultOffOnce(): Promise<void> {
  try {
    const existing = await query<{ value: string | null }>(
      "SELECT value FROM site_settings WHERE `key` = ? LIMIT 1",
      [ALLOW_EDIT_MIGRATION_KEY],
    );
    if (existing.length > 0 && existing[0]?.value === "1") {
      return;
    }

    try {
      await execute("ALTER TABLE event_forms ALTER COLUMN allow_edit SET DEFAULT 0");
    } catch {
      // Abaikan bila akun database produksi tidak diberi hak ALTER TABLE.
    }

    await execute("UPDATE event_forms SET allow_edit = 0");
    await execute(
      "INSERT INTO site_settings (id, `key`, value) VALUES (?, ?, '1') ON DUPLICATE KEY UPDATE value = '1'",
      [newId(), ALLOW_EDIT_MIGRATION_KEY],
    );
  } catch (err) {
    console.error("Gagal menjalankan migrasi satu kali allow_edit=0:", (err as Error).message);
  }
}

/**
 * Migrasi data satu kali untuk menyinkronkan formulir lama dengan collective_enabled=1
 * agar registration_type terisi 'collective'.
 */
async function ensureRegistrationTypeSyncedOnce(): Promise<void> {
  try {
    const existing = await query<{ value: string | null }>(
      "SELECT value FROM site_settings WHERE `key` = ? LIMIT 1",
      [REGISTRATION_TYPE_SYNC_KEY],
    );
    if (existing.length > 0 && existing[0]?.value === "1") {
      return;
    }

    await execute(
      "UPDATE event_forms SET registration_type = 'collective' WHERE collective_enabled = 1 AND registration_type = 'individual'",
    );
    await execute(
      "INSERT INTO site_settings (id, `key`, value) VALUES (?, ?, '1') ON DUPLICATE KEY UPDATE value = '1'",
      [newId(), REGISTRATION_TYPE_SYNC_KEY],
    );
  } catch (err) {
    console.error("Gagal menyinkronkan registration_type:", (err as Error).message);
  }
}

/**
 * Penjaga skema idempoten di luar transaksi untuk memastikan kolom WhatsApp,
 * kolom Mode Perwakilan/Kolektif, kuantitas kupon, tabel ticket_participants,
 * serta migrasi satu kali allow_edit=0 telah dijalankan tanpa downtime.
 */
export async function ensureExtendedFormTicketSchema(): Promise<void> {
  if (schemaEnsured) {
    return schemaEnsured;
  }

  schemaEnsured = (async () => {
    if (!(await isSchemaAlreadyComplete())) {
      const statements = [
        "ALTER TABLE event_forms ADD COLUMN whatsapp_enabled TINYINT(1) NOT NULL DEFAULT 0 AFTER ticket_benefits_config",
        "ALTER TABLE event_forms ADD COLUMN whatsapp_url VARCHAR(500) NULL AFTER whatsapp_enabled",
        "ALTER TABLE event_forms ADD COLUMN whatsapp_message VARCHAR(500) NULL AFTER whatsapp_url",
        "ALTER TABLE event_forms ADD COLUMN collective_enabled TINYINT(1) NOT NULL DEFAULT 0 AFTER whatsapp_message",
        "ALTER TABLE event_forms ADD COLUMN collective_ticket_mode ENUM('group_single','per_participant') NOT NULL DEFAULT 'group_single' AFTER collective_enabled",
        "ALTER TABLE event_forms ADD COLUMN collective_max_participants SMALLINT UNSIGNED NOT NULL DEFAULT 20 AFTER collective_ticket_mode",
        "ALTER TABLE event_forms ADD COLUMN collective_rep_phone_question_id VARCHAR(16) NULL AFTER collective_max_participants",
        "ALTER TABLE event_forms ADD COLUMN collective_participants_question_id VARCHAR(16) NULL AFTER collective_rep_phone_question_id",
        "ALTER TABLE form_responses ADD COLUMN participant_count INT UNSIGNED NOT NULL DEFAULT 1 AFTER form_version",
        "ALTER TABLE event_tickets ADD INDEX event_tickets_response_idx (response_id)",
        "ALTER TABLE event_tickets DROP INDEX event_tickets_response_uq",
        "ALTER TABLE event_tickets ADD COLUMN representative_name VARCHAR(120) NULL AFTER attendee_email",
        "ALTER TABLE event_tickets ADD COLUMN representative_phone VARCHAR(40) NULL AFTER representative_name",
        "ALTER TABLE event_tickets ADD COLUMN participant_count SMALLINT UNSIGNED NOT NULL DEFAULT 1 AFTER representative_phone",
        `CREATE TABLE IF NOT EXISTS ticket_participants (
          id               CHAR(36)          NOT NULL,
          ticket_id        CHAR(36)          NOT NULL,
          sort_order       SMALLINT UNSIGNED NOT NULL DEFAULT 1,
          participant_name VARCHAR(120)      NOT NULL,
          participant_note VARCHAR(120)      NULL,
          checkin_status   ENUM('unattended','attended') NOT NULL DEFAULT 'unattended',
          checkin_at       DATETIME(3)       NULL,
          checked_in_by    CHAR(36)          NULL,
          created_at       DATETIME(3)       NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
          PRIMARY KEY (id),
          KEY ticket_participants_ticket_idx (ticket_id, sort_order),
          CONSTRAINT ticket_participants_ticket_fk FOREIGN KEY (ticket_id) REFERENCES event_tickets (id) ON DELETE CASCADE,
          CONSTRAINT ticket_participants_admin_fk FOREIGN KEY (checked_in_by) REFERENCES admin_users (id) ON DELETE SET NULL
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
        "ALTER TABLE ticket_benefits ADD COLUMN total_qty SMALLINT UNSIGNED NOT NULL DEFAULT 1 AFTER benefit_name",
        "ALTER TABLE ticket_benefits ADD COLUMN claimed_qty SMALLINT UNSIGNED NOT NULL DEFAULT 0 AFTER total_qty",
        "ALTER TABLE events ADD COLUMN ticket_design VARCHAR(64) NOT NULL DEFAULT 'classic' AFTER registration_mode",
        "ALTER TABLE events ADD COLUMN cover_image_layout VARCHAR(255) NULL AFTER cover_image_url",
        "ALTER TABLE news_posts ADD COLUMN cover_image_layout VARCHAR(255) NULL AFTER cover_image_url",
        "ALTER TABLE event_forms ADD COLUMN registration_type ENUM('individual','collective','both') NOT NULL DEFAULT 'individual' AFTER collective_enabled",
        "ALTER TABLE event_forms ADD COLUMN school_quota_enabled TINYINT(1) NOT NULL DEFAULT 0 AFTER collective_participants_question_id",
        "ALTER TABLE event_forms ADD COLUMN school_quotas_config MEDIUMTEXT NULL AFTER school_quota_enabled",
        "ALTER TABLE form_responses ADD COLUMN school_id VARCHAR(32) NULL AFTER form_version",
        "ALTER TABLE form_responses ADD INDEX form_responses_form_school_idx (form_id, school_id)",
        "ALTER TABLE form_responses ADD COLUMN idempotency_key VARCHAR(64) NULL AFTER dedupe_key",
        "ALTER TABLE form_responses ADD UNIQUE KEY form_responses_idempotency_uq (form_id, idempotency_key)",
      ];

      for (const sql of statements) {
        try {
          await execute(sql);
        } catch (err) {
          if (isIgnorableSchemaError(err)) {
            continue;
          }
          schemaEnsured = null;
          throw err;
        }
      }
    }

    await ensureAllowEditDefaultOffOnce();
    await ensureRegistrationTypeSyncedOnce();
  })();

  return schemaEnsured;
}
