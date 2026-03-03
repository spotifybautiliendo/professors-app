-- =========================================================
-- V4: Agregar webhook_secret a mp_accounts
-- Permite verificar la firma HMAC de webhooks por cuenta
-- =========================================================

alter table public.mp_accounts
  add column if not exists webhook_secret text;
