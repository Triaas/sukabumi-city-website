const DEFAULT_PROD_SITE_URL = 'https://sukabumikota.go.id';
const DEFAULT_DEV_SITE_URL = 'http://localhost:3000';

export function getSiteBaseUrl(): string {
  const raw = process.env.APP_URL?.trim();
  if (raw) {
    try {
      const parsed = new URL(raw);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return raw.replace(/\/+$/, '');
      }
    } catch {
      // Abaikan APP_URL yang tidak valid dan gunakan fallback aman.
    }
  }

  return process.env.NODE_ENV === 'production'
    ? DEFAULT_PROD_SITE_URL
    : DEFAULT_DEV_SITE_URL;
}

export function stripHtmlToExcerpt(
  html: string | null | undefined,
  maxLength = 160
): string {
  if (!html) return '';
  const plain = html
    .replace(/\[embeddoc[^\]]*\]/gi, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/\s+/g, ' ')
    .trim();

  if (plain.length <= maxLength) return plain;
  return `${plain.slice(0, maxLength - 3).trimEnd()}...`;
}
