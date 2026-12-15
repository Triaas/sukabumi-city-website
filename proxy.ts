import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import {
  GATEWAY_ROLE_HEADER,
  GATEWAY_VERIFIED_HEADER,
  INTERNAL_GATEWAY_PREFIX,
  NOT_FOUND_REWRITE_PATH,
  ROLE_GATEWAY_CONFIG,
  resolveRoleByGatewaySlug,
} from '@/lib/auth/gateways';

const SESSION_COOKIE_NAME = 'sukabumi_session';
const BLOCKED_LEGACY_UPLOAD_EXT_REGEX =
  /\.(?:log|php|json|dat|mmdb|htaccess|sql|txt)$/i;

function matchesPathPrefix(lowerPathname: string, prefix: string): boolean {
  return lowerPathname === prefix || lowerPathname.startsWith(`${prefix}/`);
}

function rewriteToNotFound(request: NextRequest): NextResponse {
  const url = request.nextUrl.clone();
  url.pathname = NOT_FOUND_REWRITE_PATH;
  url.search = '';
  return NextResponse.rewrite(url);
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const lowerPathname = pathname.toLowerCase();

  // Hapus header gerbang dari request klien agar tidak dapat dipalsukan.
  const requestHeaders = new Headers(request.headers);
  requestHeaders.delete(GATEWAY_VERIFIED_HEADER);
  requestHeaders.delete(GATEWAY_ROLE_HEADER);

  if (matchesPathPrefix(lowerPathname, '/wp-content/uploads')) {
    let decodedPath = pathname;
    try {
      decodedPath = decodeURIComponent(pathname);
    } catch {
      return new NextResponse('Not Found', { status: 404 });
    }

    const cleanPath = decodedPath.replace(/\/+$/, '');
    if (BLOCKED_LEGACY_UPLOAD_EXT_REGEX.test(cleanPath)) {
      return new NextResponse('Not Found', {
        status: 404,
        headers: { 'Content-Type': 'text/plain; charset=utf-8' },
      });
    }

    return NextResponse.next({ request: { headers: requestHeaders } });
  }

  if (
    matchesPathPrefix(lowerPathname, '/login') ||
    matchesPathPrefix(lowerPathname, '/lupa-sandi') ||
    matchesPathPrefix(lowerPathname, INTERNAL_GATEWAY_PREFIX)
  ) {
    return rewriteToNotFound(request);
  }

  const trimmedPath = lowerPathname.replace(/\/+$/, '') || '/';
  const segments = trimmedPath.slice(1).split('/').filter(Boolean);

  if (
    segments.length === 1 ||
    (segments.length === 2 && segments[1] === 'lupa-sandi')
  ) {
    const matchedRole = resolveRoleByGatewaySlug(segments[0]);
    if (matchedRole) {
      const { internalKey } = ROLE_GATEWAY_CONFIG[matchedRole];
      const targetPath =
        segments.length === 2
          ? `${INTERNAL_GATEWAY_PREFIX}/${internalKey}/lupa-sandi`
          : `${INTERNAL_GATEWAY_PREFIX}/${internalKey}`;

      requestHeaders.set(GATEWAY_VERIFIED_HEADER, '1');
      requestHeaders.set(GATEWAY_ROLE_HEADER, matchedRole);

      const rewriteUrl = request.nextUrl.clone();
      rewriteUrl.pathname = targetPath;
      return NextResponse.rewrite(rewriteUrl, {
        request: { headers: requestHeaders },
      });
    }
  }

  if (
    matchesPathPrefix(lowerPathname, '/admin') ||
    matchesPathPrefix(lowerPathname, '/reporter') ||
    matchesPathPrefix(lowerPathname, '/ganti-sandi-wajib')
  ) {
    const sessionToken = request.cookies.get(SESSION_COOKIE_NAME)?.value?.trim();
    if (!sessionToken) {
      return rewriteToNotFound(request);
    }
  }

  return NextResponse.next({ request: { headers: requestHeaders } });
}

export const config = {
  matcher: [
    '/((?!api|_next/static|_next/image|images|uploads|docs|favicon\\.ico|icon\\.png|apple-icon\\.png|logo\\.png|placeholder[^/]*|lorem-ipsum\\.pdf|pdf\\.worker\\.min\\.mjs|robots\\.txt|sitemap\\.xml).*)',
  ],
};
