-- Simpan referensi pembuat pengumuman (author_id) agar nama, foto profil, dan jabatan penulis selalu sinkron dengan profil di public.users.

ALTER TABLE public.pengumuman
    ADD COLUMN IF NOT EXISTS author_id INTEGER REFERENCES public.users(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_pengumuman_author_id
    ON public.pengumuman (author_id);

-- Backfill pengumuman lama (sebelum kolom author_id ada) ke akun Super Admin utama.
UPDATE public.pengumuman
SET author_id = (
    SELECT id
    FROM public.users
    WHERE role = 'SUPER_ADMIN'
    ORDER BY is_primary DESC, id ASC
    LIMIT 1
)
WHERE author_id IS NULL;
