-- Menambahkan dukungan Google Authenticator (TOTP) untuk verifikasi step-up aksi sensitif Super Admin.

ALTER TABLE public.users
    ADD COLUMN IF NOT EXISTS totp_secret_encrypted TEXT,
    ADD COLUMN IF NOT EXISTS totp_enabled BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS totp_verified_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS totp_last_step BIGINT,
    ADD COLUMN IF NOT EXISTS totp_failed_attempts INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS totp_locked_until TIMESTAMPTZ;

ALTER TABLE public.sessions
    ADD COLUMN IF NOT EXISTS totp_verified_until TIMESTAMPTZ;
