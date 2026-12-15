-- ============================================================================
-- Migration: 011_add_berita_uuid.sql
-- Deskripsi: Memastikan kolom `uuid` tersedia, terisi, dan unik pada tabel
--            `public.berita` untuk tautan sunting `?ref=<uuid>` di CMS.
-- ============================================================================

ALTER TABLE public.berita
    ADD COLUMN IF NOT EXISTS uuid UUID DEFAULT gen_random_uuid();

UPDATE public.berita
SET uuid = gen_random_uuid()
WHERE uuid IS NULL;

ALTER TABLE public.berita
    ALTER COLUMN uuid SET DEFAULT gen_random_uuid(),
    ALTER COLUMN uuid SET NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_berita_uuid
    ON public.berita (uuid);
