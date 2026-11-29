-- =====================================================================
-- Rohkris Pelita Nusantara - Migrasi Mode Perwakilan & Daftar Peserta Kolektif
-- database/migrations/2026-11-kolektif-perwakilan.sql
-- =====================================================================

-- 1. Tambah kolom konfigurasi pendaftaran kolektif pada event_forms
ALTER TABLE event_forms
  ADD COLUMN collective_enabled TINYINT(1) NOT NULL DEFAULT 0 AFTER whatsapp_message,
  ADD COLUMN collective_ticket_mode ENUM('group_single','per_participant') NOT NULL DEFAULT 'group_single' AFTER collective_enabled,
  ADD COLUMN collective_max_participants SMALLINT UNSIGNED NOT NULL DEFAULT 20 AFTER collective_ticket_mode,
  ADD COLUMN collective_rep_phone_question_id VARCHAR(16) NULL AFTER collective_max_participants,
  ADD COLUMN collective_participants_question_id VARCHAR(16) NULL AFTER collective_rep_phone_question_id;

-- 2. Tambah kolom participant_count pada form_responses untuk perhitungan kuota per kepala
ALTER TABLE form_responses
  ADD COLUMN participant_count INT UNSIGNED NOT NULL DEFAULT 1 AFTER form_version;

-- 3. Izinkan 1 form_response menerbitkan banyak tiket (mode per_participant):
--    Buat indeks non-unik terlebih dahulu untuk foreign key sebelum menghapus indeks unik lama.
ALTER TABLE event_tickets
  ADD INDEX event_tickets_response_idx (response_id);

ALTER TABLE event_tickets
  DROP INDEX event_tickets_response_uq;

ALTER TABLE event_tickets
  ADD COLUMN representative_name VARCHAR(120) NULL AFTER attendee_email,
  ADD COLUMN representative_phone VARCHAR(40) NULL AFTER representative_name,
  ADD COLUMN participant_count SMALLINT UNSIGNED NOT NULL DEFAULT 1 AFTER representative_phone;

-- 4. Buat tabel ticket_participants untuk melacak daftar anggota & presensi per anggota pada tiket rombongan
CREATE TABLE IF NOT EXISTS ticket_participants (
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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. Tambah dukungan kuantitas kupon per kepala pada ticket_benefits
ALTER TABLE ticket_benefits
  ADD COLUMN total_qty SMALLINT UNSIGNED NOT NULL DEFAULT 1 AFTER benefit_name,
  ADD COLUMN claimed_qty SMALLINT UNSIGNED NOT NULL DEFAULT 0 AFTER total_qty;

UPDATE ticket_benefits
   SET claimed_qty = CASE WHEN status = 'claimed' THEN total_qty ELSE 0 END;
