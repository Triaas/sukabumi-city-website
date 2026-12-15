import type { MetadataRoute } from 'next';
import { getSiteBaseUrl } from '@/lib/site-url';

export default function robots(): MetadataRoute.Robots {
  const baseUrl = getSiteBaseUrl();

  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: [
        '/admin',
        '/reporter',
        '/ganti-sandi-wajib',
        '/reset-sandi',
        '/portal-gate',
        '/api',
      ],
    },
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
