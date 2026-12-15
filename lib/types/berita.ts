export type NewsStatus = 'DRAFT' | 'SUBMITTED' | 'PUBLISHED';

export type UserRole =
  | 'SUPER_ADMIN'
  | 'ADMIN_BERITA'
  | 'ADMIN_PENGUMUMAN'
  | 'REPORTER';

/**
 * Mengembalikan label bahasa Indonesia untuk status berita
 * berdasarkan peran pengguna yang sedang melihat.
 */
export function getStatusLabel(status: NewsStatus, role?: UserRole): string {
  switch (status) {
    case 'DRAFT':
      return 'Draf';
    case 'SUBMITTED':
      return role === 'REPORTER' ? 'Diserahkan' : 'Perlu Peninjauan';
    case 'PUBLISHED':
      return 'Diterbitkan';
    default:
      return status;
  }
}

const ROLE_LABELS: Record<UserRole, string> = {
  SUPER_ADMIN: 'Super Admin',
  ADMIN_BERITA: 'Admin Berita',
  ADMIN_PENGUMUMAN: 'Admin Pengumuman',
  REPORTER: 'Reporter',
};

/**
 * Mengembalikan label peran penulis dalam format yang mudah dibaca.
 */
export function getRoleLabel(role?: UserRole): string {
  if (!role) return '';
  return ROLE_LABELS[role] ?? role;
}

/**
 * Pemetaan kelas warna badge Tailwind CSS sesuai status berita.
 */
export const STATUS_COLORS: Record<
  NewsStatus,
  { bg: string; text: string; border: string; dot: string }
> = {
  DRAFT: {
    bg: 'bg-slate-100',
    text: 'text-slate-600',
    border: 'border-slate-200',
    dot: 'bg-slate-400',
  },
  SUBMITTED: {
    bg: 'bg-amber-50',
    text: 'text-amber-700',
    border: 'border-amber-200',
    dot: 'bg-amber-500',
  },
  PUBLISHED: {
    bg: 'bg-green-50',
    text: 'text-[#159447]',
    border: 'border-green-200',
    dot: 'bg-[#159447]',
  },
};

/**
 * Struktur data berita untuk sisi publik (Landing Page & /berita).
 * Kompatibel dengan BeritaClient.tsx dan komponen kartu berita di app/(public)/page.tsx.
 */
export interface BeritaPublic {
  title: string;
  slug: string;
  category: string;
  date: string;
  image?: string;
}

/**
 * Struktur detail berita lengkap untuk halaman /berita/[slug].
 */
export interface BeritaDetailPublic {
  title: string;
  content: string;
  date: string;
  image?: string | null;
  author: string;
  authorAvatarUrl?: string | null;
  categories: string[];
  caption?: string | null;
  sourceCredit?: string | null;
  status?: string | null;
}

/**
 * Struktur baris data berita untuk tabel manajemen di panel Admin & Reporter.
 */
export interface BeritaAdminRow {
  id: number | string;
  uuid: string;
  no?: string;
  title: string;
  slug: string;
  excerpt?: string;
  content?: string;
  image: string | null;
  image_url: string | null;
  caption?: string | null;
  sourceCredit?: string | null;
  categoryId?: number | null;
  categoryName: string;
  category_name: string;
  categories: string[];
  authorId?: number | null;
  author_id?: number | null;
  authorName: string;
  author_name: string;
  authorAvatarUrl?: string | null;
  author_avatar_url?: string | null;
  authorRole?: UserRole;
  author_role?: UserRole;
  status: NewsStatus;
  publishedAt: string | null;
  published_at: string | null;
  createdAt: string;
  created_at: string;
  updatedAt: string;
}

/**
 * Struktur data naskah tunggal untuk pre-fill form Edit Berita.
 */
export interface BeritaEditData {
  id: number;
  uuid: string;
  title: string;
  slug: string;
  content: string;
  category_id: number | null;
  category_name: string;
  categories?: string[];
  image_url: string | null;
  caption: string | null;
  source_credit: string | null;
  author_id?: number | null;
  author_name: string;
  author_avatar_url?: string | null;
  author_role: UserRole;
  status: NewsStatus;
  published_at: string | null;
}
