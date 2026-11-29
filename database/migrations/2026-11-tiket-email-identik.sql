-- Migrasi 2026-11: Saklar Ubah Respon Default OFF (allow_edit = 0)
-- Catatan: Aplikasi juga menjalankan migrasi satu kali ini secara otomatis
-- melalui ensureExtendedFormTicketSchema() pada lib/db/ensure-collective-schema.ts.

ALTER TABLE event_forms ALTER COLUMN allow_edit SET DEFAULT 0;

UPDATE event_forms SET allow_edit = 0;

INSERT INTO site_settings (id, `key`, value)
VALUES (UUID(), 'migration_allow_edit_default_off_v1', '1')
ON DUPLICATE KEY UPDATE value = '1';

