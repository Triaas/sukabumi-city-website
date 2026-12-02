-- Menambahkan kolom penanda Super Admin Utama (maksimal satu akun aktif di seluruh sistem).

ALTER TABLE public.users
    ADD COLUMN IF NOT EXISTS is_primary BOOLEAN NOT NULL DEFAULT FALSE;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM public.users
        WHERE is_primary = TRUE
    ) THEN
        IF EXISTS (
            SELECT 1
            FROM public.users
            WHERE LOWER(email) = 'superadmin@sukabumikota.go.id'
              AND role = 'SUPER_ADMIN'
        ) THEN
            UPDATE public.users
            SET is_primary = TRUE
            WHERE LOWER(email) = 'superadmin@sukabumikota.go.id';
        ELSE
            UPDATE public.users
            SET is_primary = TRUE
            WHERE id = (
                SELECT id
                FROM public.users
                WHERE role = 'SUPER_ADMIN'
                ORDER BY created_at ASC, id ASC
                LIMIT 1
            );
        END IF;
    END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS idx_users_single_primary_super_admin
    ON public.users (is_primary)
    WHERE is_primary = TRUE;
