import type { MetadataRoute } from 'next';
import pool from '@/lib/db/pool';
import { PROFILE_PAGE_SLUGS } from '@/lib/profile-pages/types';
import { getSiteBaseUrl } from '@/lib/site-url';

export const dynamic = 'force-dynamic';

interface SitemapRow {
  slug: string;
  updated_at: Date | string | null;
}

function toValidDate(value: Date | string | null | undefined): Date | undefined {
  if (!value) return undefined;
  const parsed = value instanceof Date ? value : new Date(value);
  return Number.isNaN(parsed.getTime()) ? undefined : parsed;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = getSiteBaseUrl();
  const now = new Date();

  const entries: MetadataRoute.Sitemap = [
    {
      url: baseUrl,
      lastModified: now,
      changeFrequency: 'daily',
      priority: 1,
    },
    {
      url: `${baseUrl}/berita`,
      lastModified: now,
      changeFrequency: 'daily',
      priority: 0.9,
    },
    {
      url: `${baseUrl}/pengumuman`,
      lastModified: now,
      changeFrequency: 'daily',
      priority: 0.9,
    },
    {
      url: `${baseUrl}/kebijakan-privasi`,
      lastModified: now,
      changeFrequency: 'yearly',
      priority: 0.3,
    },
    ...PROFILE_PAGE_SLUGS.map((slug) => ({
      url: `${baseUrl}/${slug}`,
      lastModified: now,
      changeFrequency: 'monthly' as const,
      priority: 0.7,
    })),
  ];

  try {
    const { rows: beritaRows } = await pool.query<SitemapRow>(
      `SELECT slug, COALESCE(updated_at, published_at, created_at) AS updated_at
       FROM public.berita
       WHERE status = 'PUBLISHED'
         AND (published_at IS NULL OR published_at <= NOW())
       ORDER BY COALESCE(published_at, created_at) DESC
       LIMIT 500`
    );

    for (const row of beritaRows) {
      if (!row.slug) continue;
      entries.push({
        url: `${baseUrl}/berita/${encodeURIComponent(row.slug)}`,
        lastModified: toValidDate(row.updated_at),
        changeFrequency: 'weekly',
        priority: 0.8,
      });
    }
  } catch (error) {
    console.warn('[sitemap] Gagal memuat daftar public.berita:', error);
  }

  try {
    const { rows: pengumumanRows } = await pool.query<SitemapRow>(
      `SELECT slug, COALESCE(updated_at, published_at, created_at) AS updated_at
       FROM public.pengumuman
       WHERE UPPER(status) IN ('PUBLISHED', 'PUBLISH')
         AND (published_at IS NULL OR published_at <= NOW())
       ORDER BY COALESCE(published_at, created_at) DESC
       LIMIT 200`
    );

    for (const row of pengumumanRows) {
      if (!row.slug) continue;
      entries.push({
        url: `${baseUrl}/pengumuman/${encodeURIComponent(row.slug)}`,
        lastModified: toValidDate(row.updated_at),
        changeFrequency: 'weekly',
        priority: 0.75,
      });
    }
  } catch (error) {
    console.warn('[sitemap] Gagal memuat daftar public.pengumuman:', error);
  }

  return entries;
}
