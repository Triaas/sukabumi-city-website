import type { UserRole } from './types';

export const GATEWAY_VERIFIED_HEADER = 'x-sukabumi-gateway-verified';
export const GATEWAY_ROLE_HEADER = 'x-sukabumi-gateway-role';
export const INTERNAL_GATEWAY_PREFIX = '/portal-gate';
export const NOT_FOUND_REWRITE_PATH = '/__not-found/404';

export type GatewayInternalKey =
  | 'super-admin'
  | 'admin-berita'
  | 'admin-pengumuman'
  | 'reporter';

export interface RoleGatewayConfig {
  role: UserRole;
  internalKey: GatewayInternalKey;
  envVar:
    | 'LOGIN_PATH_SUPER_ADMIN'
    | 'LOGIN_PATH_ADMIN_BERITA'
    | 'LOGIN_PATH_ADMIN_PENGUMUMAN'
    | 'LOGIN_PATH_REPORTER';
  defaultSlug: string;
  label: string;
  heading: string;
  description: string;
}

export const ROLE_ORDER: readonly UserRole[] = [
  'SUPER_ADMIN',
  'ADMIN_BERITA',
  'ADMIN_PENGUMUMAN',
  'REPORTER',
];

export const ROLE_GATEWAY_CONFIG: Record<UserRole, RoleGatewayConfig> = {
  SUPER_ADMIN: {
    role: 'SUPER_ADMIN',
    internalKey: 'super-admin',
    envVar: 'LOGIN_PATH_SUPER_ADMIN',
    defaultSlug: 'p8k3x9m2',
    label: 'Super Admin',
    heading: 'Masuk Portal Super Admin',
    description:
      'Halaman autentikasi Super Admin Portal Resmi Pemerintah Kota Sukabumi.',
  },
  ADMIN_BERITA: {
    role: 'ADMIN_BERITA',
    internalKey: 'admin-berita',
    envVar: 'LOGIN_PATH_ADMIN_BERITA',
    defaultSlug: 'v4n7r2w6',
    label: 'Admin Berita',
    heading: 'Masuk Portal Admin Berita',
    description:
      'Halaman autentikasi Admin Berita Portal Resmi Pemerintah Kota Sukabumi.',
  },
  ADMIN_PENGUMUMAN: {
    role: 'ADMIN_PENGUMUMAN',
    internalKey: 'admin-pengumuman',
    envVar: 'LOGIN_PATH_ADMIN_PENGUMUMAN',
    defaultSlug: 'q9m4z7c2',
    label: 'Admin Pengumuman',
    heading: 'Masuk Portal Admin Pengumuman',
    description:
      'Halaman autentikasi Admin Pengumuman Portal Resmi Pemerintah Kota Sukabumi.',
  },
  REPORTER: {
    role: 'REPORTER',
    internalKey: 'reporter',
    envVar: 'LOGIN_PATH_REPORTER',
    defaultSlug: 't6b2h8y5',
    label: 'Reporter',
    heading: 'Masuk Portal Reporter',
    description:
      'Halaman autentikasi Reporter Portal Resmi Pemerintah Kota Sukabumi.',
  },
};

const VALID_GATEWAY_SLUG_REGEX = /^[a-z0-9][a-z0-9_-]{3,63}$/;

const RESERVED_GATEWAY_SLUGS = new Set([
  'admin',
  'reporter',
  'login',
  'lupa-sandi',
  'reset-sandi',
  'ganti-sandi-wajib',
  'portal-gate',
  'api',
  'berita',
  'pengumuman',
  'sejarah',
  'kebijakan-privasi',
  'wp-content',
  '_next',
  'images',
  'uploads',
  'docs',
  '__not-found',
]);

const INTERNAL_KEY_TO_ROLE: Record<GatewayInternalKey, UserRole> = {
  'super-admin': 'SUPER_ADMIN',
  'admin-berita': 'ADMIN_BERITA',
  'admin-pengumuman': 'ADMIN_PENGUMUMAN',
  reporter: 'REPORTER',
};

export function isValidUserRole(
  value: string | null | undefined
): value is UserRole {
  return (
    value === 'SUPER_ADMIN' ||
    value === 'ADMIN_BERITA' ||
    value === 'ADMIN_PENGUMUMAN' ||
    value === 'REPORTER'
  );
}

export function normalizeGatewaySlug(
  rawValue: string | null | undefined
): string | null {
  if (!rawValue) return null;
  const cleaned = rawValue.trim().replace(/^\/+|\/+$/g, '').toLowerCase();
  if (!cleaned) return null;
  if (!VALID_GATEWAY_SLUG_REGEX.test(cleaned)) return null;
  if (RESERVED_GATEWAY_SLUGS.has(cleaned)) return null;
  return cleaned;
}

function readRawEnvGatewaySlug(role: UserRole): string | undefined {
  if (role === 'SUPER_ADMIN') return process.env.LOGIN_PATH_SUPER_ADMIN;
  if (role === 'ADMIN_BERITA') return process.env.LOGIN_PATH_ADMIN_BERITA;
  if (role === 'ADMIN_PENGUMUMAN') return process.env.LOGIN_PATH_ADMIN_PENGUMUMAN;
  return process.env.LOGIN_PATH_REPORTER;
}

export function getAllLoginGatewaySlugs(): Record<UserRole, string> {
  const usedSlugs = new Set<string>();
  const resolved = {} as Record<UserRole, string>;

  for (const role of ROLE_ORDER) {
    const cfg = ROLE_GATEWAY_CONFIG[role];
    const normalized = normalizeGatewaySlug(readRawEnvGatewaySlug(role));

    if (normalized && !usedSlugs.has(normalized)) {
      usedSlugs.add(normalized);
      resolved[role] = normalized;
      continue;
    }

    if (readRawEnvGatewaySlug(role)?.trim()) {
      console.warn(
        `[auth/gateways] ${cfg.envVar} tidak valid atau duplikat; memakai nilai bawaan untuk ${role}.`
      );
    }

    // Fallback tetap dijamin unik meskipun slug bawaan dipakai oleh role lain di env.
    let fallback = cfg.defaultSlug;
    while (usedSlugs.has(fallback)) {
      fallback = `${fallback}x`;
    }
    usedSlugs.add(fallback);
    resolved[role] = fallback;
  }

  return resolved;
}

export function getLoginGatewaySlug(role: UserRole): string {
  return getAllLoginGatewaySlugs()[role];
}

export function getLoginGatewayPath(role: UserRole): string {
  return `/${getLoginGatewaySlug(role)}`;
}

export function getForgotPasswordGatewayPath(role: UserRole): string {
  return `${getLoginGatewayPath(role)}/lupa-sandi`;
}

export function getAllLoginGatewayPaths(): Record<UserRole, string> {
  const slugs = getAllLoginGatewaySlugs();
  return {
    SUPER_ADMIN: `/${slugs.SUPER_ADMIN}`,
    ADMIN_BERITA: `/${slugs.ADMIN_BERITA}`,
    ADMIN_PENGUMUMAN: `/${slugs.ADMIN_PENGUMUMAN}`,
    REPORTER: `/${slugs.REPORTER}`,
  };
}

export function resolveRoleByGatewaySlug(slug: string): UserRole | null {
  const cleaned = slug.trim().toLowerCase();
  if (!cleaned) return null;

  const slugs = getAllLoginGatewaySlugs();
  for (const role of ROLE_ORDER) {
    if (slugs[role] === cleaned) {
      return role;
    }
  }
  return null;
}

export function resolveRoleByInternalKey(roleKey: string): UserRole | null {
  const cleaned = roleKey.trim().toLowerCase() as GatewayInternalKey;
  return INTERNAL_KEY_TO_ROLE[cleaned] ?? null;
}
