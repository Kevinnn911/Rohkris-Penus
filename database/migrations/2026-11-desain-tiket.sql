-- =====================================================================
-- Migrasi 2026-11: Sistem Multi-Desain E-Tiket per Kegiatan
-- Menambahkan kolom ticket_design pada tabel events untuk menyimpan
-- pilihan desain tiket ('classic', 'natal', dst.).
-- =====================================================================

ALTER TABLE events
  ADD COLUMN ticket_design VARCHAR(64) NOT NULL DEFAULT 'classic' AFTER registration_mode;

