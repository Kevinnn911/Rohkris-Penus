-- =====================================================================
-- Rohkris Pelita Nusantara - Migrasi Undangan Grup / Saluran WhatsApp
-- database/migrations/2026-11-whatsapp-formulir.sql
-- =====================================================================

ALTER TABLE event_forms
  ADD COLUMN whatsapp_enabled TINYINT(1) NOT NULL DEFAULT 0 AFTER ticket_benefits_config,
  ADD COLUMN whatsapp_url VARCHAR(500) NULL AFTER whatsapp_enabled,
  ADD COLUMN whatsapp_message VARCHAR(500) NULL AFTER whatsapp_url;

