-- Skema resmi & idempotent untuk tabel public.transparansi beserta kolom arsip WP (is_archive) dan penerbit (author_id).

CREATE TABLE IF NOT EXISTS public.transparansi (
    id SERIAL PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    slug VARCHAR(255) UNIQUE NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    effective_date DATE NOT NULL,
    pdf_url VARCHAR(500) NOT NULL,
    status VARCHAR(20) DEFAULT 'PUBLISHED' CHECK (status IN ('DRAFT', 'PUBLISHED')),
    is_archive BOOLEAN NOT NULL DEFAULT FALSE,
    author_id INTEGER REFERENCES public.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE public.transparansi
    ALTER COLUMN description SET DEFAULT '';

ALTER TABLE public.transparansi
    ADD COLUMN IF NOT EXISTS is_archive BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE public.transparansi
    ADD COLUMN IF NOT EXISTS author_id INTEGER REFERENCES public.users(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_transparansi_author_id
    ON public.transparansi (author_id);

CREATE INDEX IF NOT EXISTS idx_transparansi_status_effective_date
    ON public.transparansi (status, effective_date DESC);

-- Backfill dokumen transparansi CMS lama (non-arsip) yang belum memiliki author_id ke Super Admin utama.
UPDATE public.transparansi
SET author_id = (
    SELECT id
    FROM public.users
    WHERE role = 'SUPER_ADMIN'
    ORDER BY is_primary DESC, id ASC
    LIMIT 1
)
WHERE author_id IS NULL
  AND COALESCE(is_archive, FALSE) = FALSE;
