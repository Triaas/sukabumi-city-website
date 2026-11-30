-- ============================================================================
-- Migration: 006_create_pengumuman_table.sql
-- Deskripsi: Pembuatan skema tabel mandiri public.pengumuman untuk Modul
--            Pengumuman Publik & CMS Pemerintah Kota Sukabumi.
-- Catatan  : Skrip ini bersifat idempoten (IF NOT EXISTS) dan TIDAK mengubah
--            atau menghapus data pengumuman yang sudah ada.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.pengumuman (
    id SERIAL PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    slug VARCHAR(255) NOT NULL UNIQUE,
    nomor_pengumuman VARCHAR(100),
    content TEXT NOT NULL DEFAULT '',
    thumbnail_url TEXT,
    attachment_url TEXT,
    status VARCHAR(20) NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT', 'PUBLISHED')),
    published_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- Indeks untuk efisiensi kueri daftar pengumuman publik & panel admin
CREATE INDEX IF NOT EXISTS idx_pengumuman_status_published_at
    ON public.pengumuman (status, published_at DESC);

CREATE INDEX IF NOT EXISTS idx_pengumuman_created_at
    ON public.pengumuman (created_at DESC);
