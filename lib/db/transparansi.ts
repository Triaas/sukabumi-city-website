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
    let rows: Array<{
      id: number | string;
      title: string;
      slug: string;
      description: string | null;
      effective_date_str: string | null;
      effective_date: Date | string;
      pdfUrl: string | null;
      created_at: Date | string;
      authorName?: string | null;
      authorAvatarUrl?: string | null;
    }> = [];

    try {
      const result = await pool.query(`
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
      `);
      rows = result.rows;
    } catch (joinError: unknown) {
      const pgCode =
        typeof joinError === 'object' && joinError !== null && 'code' in joinError
          ? (joinError as { code?: string }).code
          : undefined;

      if (pgCode !== '42703' && pgCode !== '42P01') {
        throw joinError;
      }

      if (pgCode === '42P01') {
        return [];
      }

      const fallbackResult = await pool.query(`
        SELECT
          id,
          title,
          slug,
          description,
          TO_CHAR(effective_date, 'YYYY-MM-DD') AS effective_date_str,
          effective_date,
          pdf_url AS "pdfUrl",
          created_at
        FROM public.transparansi
        WHERE UPPER(status) IN ('PUBLISHED', 'PUBLISH')
          AND effective_date <= GREATEST(CURRENT_DATE, (CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Jakarta')::date)
        ORDER BY effective_date DESC, created_at DESC
      `);
      rows = fallbackResult.rows;
    }

    return rows.map((doc) => ({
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
