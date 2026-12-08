-- =============================================================================
-- Dokumentasi Migrasi & Optimasi Indeks Tabel public.berita
-- =============================================================================

-- 1. Penambahan Kolom Visibilitas & Peran Penulis
ALTER TABLE public.berita
  ADD COLUMN IF NOT EXISTS was_published BOOLEAN DEFAULT FALSE;

ALTER TABLE public.berita
  ADD COLUMN IF NOT EXISTS author_role VARCHAR(50) DEFAULT 'REPORTER';

-- Sinkronisasi nilai awal was_published untuk berita yang sudah tayang
UPDATE public.berita
SET was_published = TRUE
WHERE status = 'PUBLISHED'
  AND (was_published IS NULL OR was_published = FALSE);

-- 2. Indeks Komposit untuk Optimasi Kueri Rute Publik (getAllNews, getNewsBySlug, getRelatedNews)
CREATE INDEX IF NOT EXISTS idx_berita_public
  ON public.berita (status, published_at DESC);

-- 3. Tabel Relasi Banyak-ke-Banyak Berita & Kategori (public.berita_categories)
CREATE TABLE IF NOT EXISTS public.berita_categories (
  berita_id INT NOT NULL REFERENCES public.berita(id) ON DELETE CASCADE,
  category_id INT NOT NULL REFERENCES public.categories(id) ON DELETE CASCADE,
  position INT NOT NULL DEFAULT 0,
  PRIMARY KEY (berita_id, category_id)
);

INSERT INTO public.berita_categories (berita_id, category_id, position)
SELECT id, category_id, 0
FROM public.berita
WHERE category_id IS NOT NULL
ON CONFLICT (berita_id, category_id) DO NOTHING;

-- 4. Foto Profil Pengguna (public.users.avatar_url)
ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS avatar_url TEXT;

-- 5. Google Authenticator (TOTP) Step-Up Verification (public.users & public.sessions)
ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS totp_secret_encrypted TEXT,
  ADD COLUMN IF NOT EXISTS totp_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS totp_verified_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS totp_last_step BIGINT,
  ADD COLUMN IF NOT EXISTS totp_failed_attempts INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS totp_locked_until TIMESTAMPTZ;

ALTER TABLE public.sessions
  ADD COLUMN IF NOT EXISTS totp_verified_until TIMESTAMPTZ;



