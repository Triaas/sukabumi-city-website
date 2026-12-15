import crypto from 'crypto';
import { headers } from 'next/headers';
import pool from '@/lib/db/pool';
import type { UserRole } from './types';

export const PASSWORD_RESET_TOKEN_EXPIRY_MINUTES = 30;
export const RAW_RESET_TOKEN_HEX_REGEX = /^[0-9a-f]{64}$/i;

export function hashPasswordResetToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

const SAFE_HOST_HEADER_REGEX = /^[a-z0-9.-]+(?::\d{1,5})?$/i;

export async function resolveAppBaseUrl(): Promise<string> {
  const configured = process.env.APP_URL?.trim();
  if (configured) {
    return configured.replace(/\/+$/, '');
  }

  if (process.env.NODE_ENV === 'production') {
    console.warn(
      '[auth/password-reset] APP_URL belum diatur di produksi; menyusun tautan reset dari header Host.'
    );
  }

  try {
    const reqHeaders = await headers();
    // Utamakan header Host yang dikunci Nginx daripada X-Forwarded-Host untuk mencegah Host Header Poisoning.
    const candidateHost =
      reqHeaders.get('host')?.trim() ||
      reqHeaders.get('x-forwarded-host')?.split(',')[0]?.trim() ||
      '';
    if (candidateHost && SAFE_HOST_HEADER_REGEX.test(candidateHost)) {
      const forwardedProto = reqHeaders
        .get('x-forwarded-proto')
        ?.split(',')[0]
        ?.trim()
        .toLowerCase();
      const proto =
        forwardedProto === 'http' || forwardedProto === 'https'
          ? forwardedProto
          : candidateHost.startsWith('localhost') ||
              candidateHost.startsWith('127.0.0.1')
            ? 'http'
            : 'https';
      return `${proto}://${candidateHost}`;
    }
  } catch {
    // Fallback aman apabila konteks header request tidak tersedia.
  }

  return 'http://localhost:3000';
}

export async function buildPasswordResetUrl(rawToken: string): Promise<string> {
  const baseUrl = await resolveAppBaseUrl();
  return `${baseUrl}/reset-sandi?token=${encodeURIComponent(rawToken)}`;
}

export async function createPasswordResetToken(
  userId: number
): Promise<{ rawToken: string; expiresAt: Date }> {
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashPasswordResetToken(rawToken);
  const expiresAt = new Date(
    Date.now() + PASSWORD_RESET_TOKEN_EXPIRY_MINUTES * 60 * 1000
  );

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(
      `DELETE FROM public.password_reset_tokens
       WHERE expires_at <= NOW()`
    );
    // Hanya tautan reset terbaru yang aktif untuk satu akun.
    await client.query(
      `UPDATE public.password_reset_tokens
       SET used_at = NOW()
       WHERE user_id = $1
         AND used_at IS NULL`,
      [userId]
    );
    await client.query(
      `INSERT INTO public.password_reset_tokens (user_id, token_hash, expires_at)
       VALUES ($1, $2, $3)`,
      [userId, tokenHash, expiresAt.toISOString()]
    );
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }

  return { rawToken, expiresAt };
}

export type ResetTokenValidationResult =
  | {
      valid: true;
      userId: number;
      email: string;
      name: string;
      role: UserRole;
    }
  | {
      valid: false;
      reason: 'missing' | 'invalid' | 'used' | 'expired';
    };

export async function validatePasswordResetToken(
  rawToken: string | null | undefined
): Promise<ResetTokenValidationResult> {
  const trimmed = rawToken?.trim() || '';
  if (!trimmed) {
    return { valid: false, reason: 'missing' };
  }

  if (!RAW_RESET_TOKEN_HEX_REGEX.test(trimmed)) {
    return { valid: false, reason: 'invalid' };
  }

  const tokenHash = hashPasswordResetToken(trimmed);
  const { rows } = await pool.query<{
    user_id: number;
    expires_at: Date | string;
    used_at: Date | string | null;
    email: string;
    name: string;
    role: UserRole;
    is_active: boolean;
  }>(
    `SELECT
       t.user_id,
       t.expires_at,
       t.used_at,
       u.email,
       u.name,
       u.role,
       u.is_active
     FROM public.password_reset_tokens t
     INNER JOIN public.users u ON u.id = t.user_id
     WHERE t.token_hash = $1
     LIMIT 1`,
    [tokenHash]
  );

  const row = rows[0];
  if (!row || !row.is_active) {
    return { valid: false, reason: 'invalid' };
  }

  if (row.used_at) {
    return { valid: false, reason: 'used' };
  }

  const expiresAt =
    row.expires_at instanceof Date ? row.expires_at : new Date(row.expires_at);
  if (Number.isNaN(expiresAt.getTime()) || expiresAt.getTime() <= Date.now()) {
    return { valid: false, reason: 'expired' };
  }

  return {
    valid: true,
    userId: Number(row.user_id),
    email: row.email,
    name: row.name,
    role: row.role,
  };
}
