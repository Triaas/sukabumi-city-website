import crypto from 'crypto';
import { cookies } from 'next/headers';
import * as OTPAuth from 'otpauth';
import QRCode from 'qrcode';
import pool from '@/lib/db/pool';
import { hashSessionToken, SESSION_COOKIE_NAME } from './session';

export const TOTP_STEP_UP_MINUTES = 10;
const TOTP_PERIOD_SECONDS = 30;
const TOTP_DIGITS = 6;
const TOTP_WINDOW = 1;
const TOTP_MAX_FAILED_ATTEMPTS = 5;
const TOTP_LOCKOUT_MINUTES = 15;
const ENCRYPTION_VERSION = 'v1';
const HEX_64_REGEX = /^[0-9a-f]{64}$/i;
const TOTP_CODE_REGEX = /^\d{6}$/;

function getTotpIssuer(): string {
  const custom = process.env.TOTP_ISSUER?.trim();
  if (custom) return custom;
  return process.env.NODE_ENV === 'production'
    ? 'Portal Kota Sukabumi'
    : 'Portal Kota Sukabumi (Lokal)';
}

function getEncryptionKey(): Buffer {
  const raw = process.env.TOTP_ENCRYPTION_KEY?.trim() ?? '';
  if (!HEX_64_REGEX.test(raw)) {
    throw new Error(
      'Variabel lingkungan TOTP_ENCRYPTION_KEY wajib diisi dengan 64 karakter hex (32 byte).'
    );
  }
  return Buffer.from(raw, 'hex');
}

export function encryptTotpSecret(base32Secret: string): string {
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([
    cipher.update(base32Secret, 'utf8'),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();
  return [
    ENCRYPTION_VERSION,
    iv.toString('hex'),
    authTag.toString('hex'),
    encrypted.toString('hex'),
  ].join(':');
}

export function decryptTotpSecret(payload: string): string {
  const parts = payload.split(':');
  if (parts.length !== 4 || parts[0] !== ENCRYPTION_VERSION) {
    throw new Error('Format data enkripsi TOTP tidak valid.');
  }

  const key = getEncryptionKey();
  const iv = Buffer.from(parts[1], 'hex');
  const authTag = Buffer.from(parts[2], 'hex');
  const ciphertext = Buffer.from(parts[3], 'hex');

  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(authTag);
  const decrypted = Buffer.concat([
    decipher.update(ciphertext),
    decipher.final(),
  ]);
  return decrypted.toString('utf8');
}

export function normalizeTotpCode(rawCode: string): string {
  return (rawCode || '').replace(/[\s-]+/g, '').trim();
}

export interface TotpEnrollmentPayload {
  secretBase32: string;
  encryptedSecret: string;
  otpauthUri: string;
  qrDataUrl: string;
  issuer: string;
}

export async function createTotpEnrollmentPayload(
  email: string
): Promise<TotpEnrollmentPayload> {
  const issuer = getTotpIssuer();
  const secret = new OTPAuth.Secret({ size: 20 });
  const totp = new OTPAuth.TOTP({
    issuer,
    label: email,
    algorithm: 'SHA1',
    digits: TOTP_DIGITS,
    period: TOTP_PERIOD_SECONDS,
    secret,
  });

  const otpauthUri = totp.toString();
  const qrDataUrl = await QRCode.toDataURL(otpauthUri, {
    width: 220,
    margin: 2,
    errorCorrectionLevel: 'M',
    color: {
      dark: '#172135',
      light: '#ffffff',
    },
  });

  return {
    secretBase32: secret.base32,
    encryptedSecret: encryptTotpSecret(secret.base32),
    otpauthUri,
    qrDataUrl,
    issuer,
  };
}

export interface TotpVerificationResult {
  valid: boolean;
  error?: string;
  locked?: boolean;
  retryAfterSeconds?: number;
  matchedStep?: number;
}

interface UserTotpRow {
  email: string;
  totp_secret_encrypted: string | null;
  totp_enabled: boolean;
  totp_last_step: string | number | null;
  totp_failed_attempts: number;
  totp_locked_until: Date | string | null;
}

function buildTotpInstance(email: string, secretBase32: string): OTPAuth.TOTP {
  return new OTPAuth.TOTP({
    issuer: getTotpIssuer(),
    label: email,
    algorithm: 'SHA1',
    digits: TOTP_DIGITS,
    period: TOTP_PERIOD_SECONDS,
    secret: OTPAuth.Secret.fromBase32(secretBase32),
  });
}

export async function verifyUserTotpCode(
  userId: number,
  rawCode: string,
  options?: { allowPendingEnrollment?: boolean }
): Promise<TotpVerificationResult> {
  const normalizedCode = normalizeTotpCode(rawCode);
  if (!TOTP_CODE_REGEX.test(normalizedCode)) {
    return {
      valid: false,
      error: 'Kode Google Authenticator wajib terdiri dari 6 digit angka.',
    };
  }

  const { rows } = await pool.query<UserTotpRow>(
    `SELECT
       email,
       totp_secret_encrypted,
       totp_enabled,
       totp_last_step,
       totp_failed_attempts,
       totp_locked_until
     FROM public.users
     WHERE id = $1
       AND is_active = TRUE
     LIMIT 1`,
    [userId]
  );

  const row = rows[0];
  if (!row) {
    return { valid: false, error: 'Akun pengguna tidak ditemukan atau nonaktif.' };
  }

  if (!options?.allowPendingEnrollment && !row.totp_enabled) {
    return {
      valid: false,
      error: 'Google Authenticator belum diaktifkan pada akun ini.',
    };
  }

  if (!row.totp_secret_encrypted) {
    return {
      valid: false,
      error:
        'Pengaturan Google Authenticator belum dimulai. Silakan muat ulang QR Code.',
    };
  }

  if (row.totp_locked_until) {
    const lockedUntil =
      row.totp_locked_until instanceof Date
        ? row.totp_locked_until
        : new Date(row.totp_locked_until);
    const remainingMs = lockedUntil.getTime() - Date.now();
    if (remainingMs > 0) {
      const retryAfterSeconds = Math.max(1, Math.ceil(remainingMs / 1000));
      const remainingMinutes = Math.ceil(retryAfterSeconds / 60);
      return {
        valid: false,
        locked: true,
        retryAfterSeconds,
        error: `Terlalu banyak kode salah. Coba lagi dalam ${remainingMinutes} menit.`,
      };
    }
  }

  let secretBase32: string;
  try {
    secretBase32 = decryptTotpSecret(row.totp_secret_encrypted);
  } catch (error) {
    console.error('Error decrypting TOTP secret:', error);
    return {
      valid: false,
      error:
        'Konfigurasi enkripsi Google Authenticator bermasalah. Hubungi administrator server.',
    };
  }

  const nowMs = Date.now();
  const totp = buildTotpInstance(row.email, secretBase32);
  const delta = totp.validate({
    token: normalizedCode,
    window: TOTP_WINDOW,
    timestamp: nowMs,
  });

  if (delta === null) {
    const nextAttempts = Number(row.totp_failed_attempts || 0) + 1;
    if (nextAttempts >= TOTP_MAX_FAILED_ATTEMPTS) {
      await pool.query(
        `UPDATE public.users
         SET totp_failed_attempts = 0,
             totp_locked_until = NOW() + ($2 * INTERVAL '1 minute'),
             updated_at = NOW()
         WHERE id = $1`,
        [userId, TOTP_LOCKOUT_MINUTES]
      );
      return {
        valid: false,
        locked: true,
        retryAfterSeconds: TOTP_LOCKOUT_MINUTES * 60,
        error: `Kode salah 5 kali berturut-turut. Verifikasi dikunci selama ${TOTP_LOCKOUT_MINUTES} menit.`,
      };
    }

    await pool.query(
      `UPDATE public.users
       SET totp_failed_attempts = $2,
           totp_locked_until = NULL,
           updated_at = NOW()
       WHERE id = $1`,
      [userId, nextAttempts]
    );

    const remainingTries = TOTP_MAX_FAILED_ATTEMPTS - nextAttempts;
    return {
      valid: false,
      error: `Kode Google Authenticator tidak sesuai. Sisa ${remainingTries} percobaan lagi.`,
    };
  }

  const matchedStep = Math.floor(nowMs / 1000 / TOTP_PERIOD_SECONDS) + delta;
  const lastStep =
    row.totp_last_step !== null && row.totp_last_step !== undefined
      ? Number(row.totp_last_step)
      : null;

  // Tolak kode dari slot waktu yang sama atau lebih lama untuk mencegah replay attack.
  if (lastStep !== null && matchedStep <= lastStep) {
    return {
      valid: false,
      error:
        'Kode autentikator ini sudah pernah digunakan. Tunggu kode 6 digit berikutnya.',
    };
  }

  await pool.query(
    `UPDATE public.users
     SET totp_last_step = $2,
         totp_failed_attempts = 0,
         totp_locked_until = NULL,
         updated_at = NOW()
     WHERE id = $1`,
    [userId, matchedStep]
  );

  return { valid: true, matchedStep };
}

async function getCurrentSessionTokenHash(): Promise<string | null> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value?.trim();
  if (!rawToken || !/^[0-9a-f]{64}$/i.test(rawToken)) {
    return null;
  }
  return hashSessionToken(rawToken);
}

export async function getCurrentSessionStepUpUntil(): Promise<Date | null> {
  const tokenHash = await getCurrentSessionTokenHash();
  if (!tokenHash) return null;

  const { rows } = await pool.query<{ totp_verified_until: Date | string | null }>(
    `SELECT totp_verified_until
     FROM public.sessions
     WHERE token_hash = $1
       AND expires_at > NOW()
       AND totp_verified_until > NOW()
     LIMIT 1`,
    [tokenHash]
  );

  const value = rows[0]?.totp_verified_until;
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export async function grantCurrentSessionStepUp(
  minutes: number = TOTP_STEP_UP_MINUTES
): Promise<Date | null> {
  const tokenHash = await getCurrentSessionTokenHash();
  if (!tokenHash) return null;

  const { rows } = await pool.query<{ totp_verified_until: Date | string }>(
    `UPDATE public.sessions
     SET totp_verified_until = NOW() + ($2 * INTERVAL '1 minute')
     WHERE token_hash = $1
       AND expires_at > NOW()
     RETURNING totp_verified_until`,
    [tokenHash, minutes]
  );

  const value = rows[0]?.totp_verified_until;
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export async function clearCurrentSessionStepUp(): Promise<void> {
  const tokenHash = await getCurrentSessionTokenHash();
  if (!tokenHash) return;

  await pool.query(
    `UPDATE public.sessions
     SET totp_verified_until = NULL
     WHERE token_hash = $1`,
    [tokenHash]
  );
}
