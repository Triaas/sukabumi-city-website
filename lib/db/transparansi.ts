import pool from './pool';

export interface PublicTransparansiDoc {
  id: number;
  title: string;
  slug: string;
  type: string;
  category: string;
  description: string;
  date: string;
  pdfUrl: string | null;
  authorName: string;
  authorAvatarUrl: string | null;
}

function formatEffectiveDateIndo(
  value: Date | string | null | undefined
): string {
  if (!value) return '-';
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value.trim())) {
    const parsed = new Date(`${value.trim()}T00:00:00+07:00`);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        timeZone: 'Asia/Jakarta',
      });
    }
  }
  const dateObj = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(dateObj.getTime())) return '-';
  return dateObj.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Asia/Jakarta',
  });
}

export async function getTransparansiDokumen(): Promise<PublicTransparansiDoc[]> {
  try {
    const query = `
      SELECT
        t.id,
        t.title,
        t.slug,
        t.description,
        TO_CHAR(t.effective_date, 'YYYY-MM-DD') AS effective_date_str,
        t.effective_date,
        t.pdf_url AS "pdfUrl",
        t.created_at,
        u.name AS "authorName",
        u.avatar_url AS "authorAvatarUrl"
      FROM public.transparansi t
      LEFT JOIN public.users u ON u.id = t.author_id
      WHERE UPPER(t.status) IN ('PUBLISHED', 'PUBLISH')
        AND t.effective_date <= GREATEST(CURRENT_DATE, (CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Jakarta')::date)
      ORDER BY t.effective_date DESC, t.created_at DESC
    `;
    const { rows } = await pool.query(query);

    return rows.map((doc: any) => ({
      id: Number(doc.id),
      title: doc.title,
      slug: doc.slug,
      type: 'PDF',
      category: 'Transparansi Dokumen Daerah',
      description: (doc.description || '').trim(),
      date: formatEffectiveDateIndo(doc.effective_date_str || doc.effective_date),
      pdfUrl: doc.pdfUrl || null,
      authorName: (doc.authorName || '').trim() || 'Pemerintah Kota Sukabumi',
      authorAvatarUrl: doc.authorAvatarUrl || null,
    }));
  } catch (error) {
    console.error('Error fetching transparansi dokumen:', error);
    return [];
  }
}
