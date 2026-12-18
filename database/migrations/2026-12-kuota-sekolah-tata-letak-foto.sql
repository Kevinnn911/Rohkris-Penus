-- =====================================================================
-- Migrasi: Kuota Per Sekolah, 3 Mode Pendaftaran, & Tata Letak Foto
--
-- Jalankan sekali pada database produksi yang sudah ada sebelum/saat
-- men-deploy versi baru:
--   sudo mysql rohkris < database/migrations/2026-12-kuota-sekolah-tata-letak-foto.sql
--
-- Bila salah satu kolom sudah pernah dibuat (Duplicate column name),
-- lewati baris ALTER tersebut dan jalankan baris berikutnya.
-- =====================================================================

SET NAMES utf8mb4;

-- 1. Tata letak foto sampul pada kegiatan & berita (JSON: fit, posX, posY, zoom)
ALTER TABLE events
  ADD COLUMN cover_image_layout VARCHAR(255) NULL AFTER cover_image_url;

ALTER TABLE news_posts
  ADD COLUMN cover_image_layout VARCHAR(255) NULL AFTER cover_image_url;

-- 2. Mode pendaftaran 3 pilihan (individual / collective / both) & kuota per sekolah
ALTER TABLE event_forms
  ADD COLUMN registration_type ENUM('individual','collective','both') NOT NULL DEFAULT 'individual'
  AFTER collective_enabled;

ALTER TABLE event_forms
  ADD COLUMN school_quota_enabled TINYINT(1) NOT NULL DEFAULT 0
  AFTER collective_participants_question_id;

ALTER TABLE event_forms
  ADD COLUMN school_quotas_config MEDIUMTEXT NULL
  AFTER school_quota_enabled;

-- 3. Kolom school_id terindeks pada form_responses untuk perhitungan kuota atomik
ALTER TABLE form_responses
  ADD COLUMN school_id VARCHAR(32) NULL AFTER form_version;

ALTER TABLE form_responses
  ADD INDEX form_responses_form_school_idx (form_id, school_id);

-- 4. Sinkronisasi mundur: formulir PJ lama (collective_enabled = 1) -> registration_type = 'collective'
UPDATE event_forms
   SET registration_type = 'collective'
 WHERE collective_enabled = 1
   AND registration_type = 'individual';

INSERT IGNORE INTO site_settings (id, `key`, value)
VALUES ('00000000-0000-4000-8000-000000000002', 'migration_registration_type_sync_v1', '1');
