'use server';

import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import pool from '@/lib/db/pool';
import { sendPasswordResetEmail } from '@/lib/email/mailer';
import {
  deleteUploadedFileSafely,
  isUploadValidationError,
  saveUserAvatarImage,
} from '@/lib/upload';
import {
  buildAuthRateLimitKey,
  getClientIpFromHeaders,
  getRateLimitStatus,
  RATE_LIMIT_ERROR_MESSAGE,
  recordFailedAttempt,
  resetRateLimit,
} from '@/lib/security/rate-limit';
import {
  hashPassword,
  isPasswordExpired,
  isPasswordReused,
  validatePasswordStrength,
  verifyPassword,
} from './password';
import {
  buildPasswordResetUrl,
  createPasswordResetToken,
  hashPasswordResetToken,
  PASSWORD_RESET_TOKEN_EXPIRY_MINUTES,
  RAW_RESET_TOKEN_HEX_REGEX,
} from './password-reset';
import {
  createSession,
  destroyCurrentSession,
  getCurrentUser,
  requireAuth,
  requireRole,
} from './session';
import {
  clearCurrentSessionStepUp,
  createTotpEnrollmentPayload,
  grantCurrentSessionStepUp,
  verifyUserTotpCode,
} from './totp';
import {
  GATEWAY_ROLE_HEADER,
  GATEWAY_VERIFIED_HEADER,
  getLoginGatewayPath,
  isValidUserRole,
} from './gateways';
import {
  getDefaultDashboardPath,
  resolveSafeRedirectPath,
  type AuthActionResult,
  type UserRole,
} from './types';

// Hash pembanding konstan (cost 12) agar waktu respons email tidak terdaftar setara dengan sandi salah.
const TIMING_SAFE_DUMMY_HASH =
  '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewdBPj4oL9S1G5W2';

const GENERIC_LOGIN_ERROR = 'Email atau kata sandi salah';
const REUSED_PASSWORD_ERROR =
  'Kata sandi baru tidak boleh sama dengan kata sandi yang pernah digunakan sebelumnya.';

interface LoginUserRow {
  id: number;
  email: string;
  password_hash: string;
  role: UserRole;
  is_active: boolean;
  password_changed_at: Date | string;
  must_change_password: boolean;
}

async function resolveTrustedGatewayRole(): Promise<UserRole | null> {
  const reqHeaders = await headers();
  if (reqHeaders.get(GATEWAY_VERIFIED_HEADER) !== '1') {
    return null;
  }
  const role = reqHeaders.get(GATEWAY_ROLE_HEADER);
  return isValidUserRole(role) ? role : null;
}

export async function loginAction(
  formData: FormData
): Promise<AuthActionResult> {
  const gatewayRole = await resolveTrustedGatewayRole();
  if (!gatewayRole) {
    return {
      success: false,
      error: GENERIC_LOGIN_ERROR,
    };
  }

  const email = ((formData.get('email') as string) || '').trim().toLowerCase();
  const password = (formData.get('password') as string) || '';
  const rawRemember = formData.get('remember_me');
  const rememberMe = rawRemember === 'true' || rawRemember === 'on';
  const nextPath = ((formData.get('next') as string) || '').trim();

  if (!email || !password) {
    return {
      success: false,
      error: 'Email dan kata sandi wajib diisi.',
    };
  }

  const clientIp = await getClientIpFromHeaders();
  const rateLimitKey = buildAuthRateLimitKey('login', clientIp, email);
  const rateLimitStatus = getRateLimitStatus(rateLimitKey);
  if (rateLimitStatus.limited) {
    return {
      success: false,
      error: RATE_LIMIT_ERROR_MESSAGE,
      retryAfterSeconds: rateLimitStatus.retryAfterSeconds,
    };
  }

  let redirectTarget: string | null = null;

  try {
    const { rows } = await pool.query<LoginUserRow>(
      `SELECT
         id,
         email,
         password_hash,
         role,
         is_active,
         password_changed_at,
         must_change_password
       FROM public.users
       WHERE LOWER(email) = LOWER($1)
       LIMIT 1`,
      [email]
    );

    const user = rows[0];
    if (!user) {
      await verifyPassword(password, TIMING_SAFE_DUMMY_HASH);
      recordFailedAttempt(rateLimitKey);
      return { success: false, error: GENERIC_LOGIN_ERROR };
    }

    const passwordMatches = await verifyPassword(password, user.password_hash);
    if (!passwordMatches || !user.is_active || user.role !== gatewayRole) {
      recordFailedAttempt(rateLimitKey);
      return { success: false, error: GENERIC_LOGIN_ERROR };
    }

    resetRateLimit(rateLimitKey);
    await createSession(Number(user.id), { rememberMe });

    const changedAt =
      user.password_changed_at instanceof Date
        ? user.password_changed_at
        : new Date(user.password_changed_at);

    const needsPasswordUpdate =
      Boolean(user.must_change_password) || isPasswordExpired(changedAt);

    redirectTarget = needsPasswordUpdate
      ? '/ganti-sandi-wajib'
      : resolveSafeRedirectPath(nextPath, user.role);
  } catch (error) {
    console.error('Error in loginAction:', error);
    return {
      success: false,
      error: 'Terjadi gangguan pada server autentikasi. Silakan coba kembali.',
    };
  }

  redirect(redirectTarget);
}

async function applyUserPasswordChange(
  userId: number,
  currentPassword: string,
  newPassword: string,
  confirmPassword: string
): Promise<AuthActionResult> {
  const clientIp = await getClientIpFromHeaders();
  const rateLimitKey = buildAuthRateLimitKey(
    'password-change',
    clientIp,
    userId
  );
  const rateLimitStatus = getRateLimitStatus(rateLimitKey);
  if (rateLimitStatus.limited) {
    return {
      success: false,
      error: RATE_LIMIT_ERROR_MESSAGE,
      retryAfterSeconds: rateLimitStatus.retryAfterSeconds,
    };
  }

  if (!currentPassword) {
    return { success: false, error: 'Kata sandi saat ini wajib diisi.' };
  }

  if (!newPassword) {
    return { success: false, error: 'Kata sandi baru wajib diisi.' };
  }

  if (!confirmPassword) {
    return {
      success: false,
      error: 'Konfirmasi kata sandi baru wajib diisi.',
    };
  }

  if (newPassword !== confirmPassword) {
    return {
      success: false,
      error: 'Konfirmasi kata sandi baru tidak cocok.',
    };
  }

  const strength = validatePasswordStrength(newPassword);
  if (!strength.valid) {
    return { success: false, error: strength.error };
  }

  const { rows } = await pool.query<{ password_hash: string; is_active: boolean }>(
    `SELECT password_hash, is_active
     FROM public.users
     WHERE id = $1
     LIMIT 1`,
    [userId]
  );

  const userRow = rows[0];
  if (!userRow || !userRow.is_active) {
    return {
      success: false,
      error: 'Akun tidak ditemukan atau sudah tidak aktif.',
    };
  }

  const isCurrentValid = await verifyPassword(
    currentPassword,
    userRow.password_hash
  );
  if (!isCurrentValid) {
    recordFailedAttempt(rateLimitKey);
    return {
      success: false,
      error: 'Kata sandi saat ini tidak sesuai.',
    };
  }

  const reused = await isPasswordReused(userId, newPassword);
  if (reused) {
    return {
      success: false,
      error: REUSED_PASSWORD_ERROR,
    };
  }

  const nextHash = await hashPassword(newPassword);
  const client = await pool.connect();

  try {
    await client.query('BEGIN');
    await client.query(
      `UPDATE public.users
       SET password_hash = $1,
           password_changed_at = NOW(),
           must_change_password = FALSE,
           updated_at = NOW()
       WHERE id = $2`,
      [nextHash, userId]
    );
    await client.query(
      `INSERT INTO public.password_histories (user_id, password_hash, created_at)
       VALUES ($1, $2, NOW())`,
      [userId, nextHash]
    );
    await client.query(`DELETE FROM public.sessions WHERE user_id = $1`, [
      userId,
    ]);
    await client.query('COMMIT');
  } catch (txError) {
    await client.query('ROLLBACK');
    throw txError;
  } finally {
    client.release();
  }

  resetRateLimit(rateLimitKey);
  await createSession(userId);

  return { success: true };
}

export async function forceChangePasswordAction(
  formData: FormData
): Promise<AuthActionResult> {
  const user = await getCurrentUser();
  if (!user) {
    notFound();
  }

  const currentPassword = (formData.get('current_password') as string) || '';
  const newPassword = (formData.get('new_password') as string) || '';
  const confirmPassword = (formData.get('confirm_password') as string) || '';

  let result: AuthActionResult;
  try {
    result = await applyUserPasswordChange(
      user.id,
      currentPassword,
      newPassword,
      confirmPassword
    );
  } catch (error) {
    console.error('Error in forceChangePasswordAction:', error);
    return {
      success: false,
      error: 'Gagal memperbarui kata sandi. Silakan coba kembali.',
    };
  }

  if (!result.success) {
    return result;
  }

  redirect(getDefaultDashboardPath(user.role));
}

export async function logoutAction(): Promise<void> {
  const user = await getCurrentUser();
  await destroyCurrentSession();
  redirect(user ? getLoginGatewayPath(user.role) : '/');
}

export async function updateOwnProfileAction(
  formData: FormData
): Promise<AuthActionResult> {
  const user = await requireAuth();

  const canEditName = user.role === 'SUPER_ADMIN';
  let nextName = user.name;

  if (canEditName) {
    const submittedName = ((formData.get('name') as string) || '').trim();
    if (!submittedName) {
      return {
        success: false,
        error: 'Nama lengkap tidak boleh kosong.',
      };
    }

    if (submittedName.length > 150) {
      return {
        success: false,
        error: 'Nama lengkap tidak boleh melebihi 150 karakter.',
      };
    }

    nextName = submittedName;
  }

  const avatarEntry = formData.get('avatar');
  const avatarFile =
    avatarEntry instanceof File && avatarEntry.size > 0 ? avatarEntry : null;
  const removeAvatar = formData.get('remove_avatar') === 'true';

  if (!canEditName && !avatarFile && !removeAvatar) {
    return {
      success: false,
      error: 'Tidak ada perubahan profil yang perlu disimpan.',
    };
  }

  const previousAvatarUrl = user.avatarUrl;
  let nextAvatarUrl: string | null = previousAvatarUrl;
  let uploadedAvatarUrl: string | null = null;

  if (avatarFile) {
    try {
      uploadedAvatarUrl = await saveUserAvatarImage(avatarFile);
      nextAvatarUrl = uploadedAvatarUrl;
    } catch (error) {
      if (isUploadValidationError(error)) {
        return {
          success: false,
          error: error.message,
        };
      }
      console.error('Error uploading user avatar:', error);
      return {
        success: false,
        error: 'Gagal mengunggah foto profil. Silakan coba kembali.',
      };
    }
  } else if (removeAvatar) {
    nextAvatarUrl = null;
  }

  try {
    await pool.query(
      `UPDATE public.users
       SET name = $1,
           avatar_url = $2,
           updated_at = NOW()
       WHERE id = $3
         AND is_active = TRUE`,
      [nextName, nextAvatarUrl, user.id]
    );

    if (previousAvatarUrl && previousAvatarUrl !== nextAvatarUrl) {
      await deleteUploadedFileSafely(previousAvatarUrl);
    }

    revalidatePath('/admin', 'layout');
    revalidatePath('/admin/profil');
    revalidatePath('/admin/berita');
    revalidatePath('/admin/berita/tambah');
    revalidatePath('/admin/pengumuman');
    revalidatePath('/admin/transparansi');
    revalidatePath('/api/transparansi-dokumen');
    revalidatePath('/');
    revalidatePath('/reporter', 'layout');
    revalidatePath('/reporter/profil');
    revalidatePath('/reporter/berita/tambah');
    revalidatePath('/berita/[slug]', 'page');
    revalidatePath('/pengumuman/[slug]', 'page');

    return {
      success: true,
      name: nextName,
      avatarUrl: nextAvatarUrl,
    };
  } catch (error) {
    if (uploadedAvatarUrl) {
      await deleteUploadedFileSafely(uploadedAvatarUrl);
    }
    console.error('Error in updateOwnProfileAction:', error);
    return {
      success: false,
      error: 'Gagal memperbarui profil akun.',
    };
  }
}

export async function changeOwnPasswordAction(
  formData: FormData
): Promise<AuthActionResult> {
  const user = await requireAuth();

  const currentPassword = (formData.get('current_password') as string) || '';
  const newPassword = (formData.get('new_password') as string) || '';
  const confirmPassword = (formData.get('confirm_password') as string) || '';

  try {
    return await applyUserPasswordChange(
      user.id,
      currentPassword,
      newPassword,
      confirmPassword
    );
  } catch (error) {
    console.error('Error in changeOwnPasswordAction:', error);
    return {
      success: false,
      error: 'Gagal memperbarui kata sandi.',
    };
  }
}

export interface TotpSetupActionResult {
  success: boolean;
  error?: string;
  data?: {
    qrDataUrl: string;
    secretBase32: string;
    issuer: string;
  };
}

export async function beginTotpSetupAction(input: {
  currentPassword: string;
}): Promise<TotpSetupActionResult> {
  const user = await requireRole(['SUPER_ADMIN']);
  const currentPassword = input.currentPassword || '';

  if (!currentPassword) {
    return {
      success: false,
      error: 'Kata sandi saat ini wajib diisi untuk memulai aktivasi.',
    };
  }

  const clientIp = await getClientIpFromHeaders();
  const rateLimitKey = buildAuthRateLimitKey('totp-setup', clientIp, user.id);
  const rateLimitStatus = getRateLimitStatus(rateLimitKey);
  if (rateLimitStatus.limited) {
    return { success: false, error: RATE_LIMIT_ERROR_MESSAGE };
  }

  try {
    const { rows } = await pool.query<{
      password_hash: string;
      totp_enabled: boolean;
    }>(
      `SELECT password_hash, totp_enabled
       FROM public.users
       WHERE id = $1
         AND is_active = TRUE
       LIMIT 1`,
      [user.id]
    );

    const row = rows[0];
    if (!row) {
      return { success: false, error: 'Akun pengguna tidak ditemukan.' };
    }

    if (row.totp_enabled) {
      return {
        success: false,
        error:
          'Google Authenticator sudah aktif pada akun ini. Nonaktifkan terlebih dahulu jika ingin mengatur ulang.',
      };
    }

    const matches = await verifyPassword(currentPassword, row.password_hash);
    if (!matches) {
      recordFailedAttempt(rateLimitKey);
      return {
        success: false,
        error: 'Kata sandi saat ini tidak sesuai.',
      };
    }

    resetRateLimit(rateLimitKey);
    const enrollment = await createTotpEnrollmentPayload(user.email);

    await pool.query(
      `UPDATE public.users
       SET totp_secret_encrypted = $1,
           totp_enabled = FALSE,
           totp_last_step = NULL,
           totp_failed_attempts = 0,
           totp_locked_until = NULL,
           updated_at = NOW()
       WHERE id = $2`,
      [enrollment.encryptedSecret, user.id]
    );

    return {
      success: true,
      data: {
        qrDataUrl: enrollment.qrDataUrl,
        secretBase32: enrollment.secretBase32,
        issuer: enrollment.issuer,
      },
    };
  } catch (error) {
    console.error('Error in beginTotpSetupAction:', error);
    return {
      success: false,
      error:
        'Gagal menyiapkan QR Code Google Authenticator. Pastikan konfigurasi server sudah benar.',
    };
  }
}

export async function confirmTotpSetupAction(input: {
  totpCode: string;
}): Promise<AuthActionResult> {
  const user = await requireRole(['SUPER_ADMIN']);

  try {
    const verification = await verifyUserTotpCode(user.id, input.totpCode, {
      allowPendingEnrollment: true,
    });
    if (!verification.valid) {
      return {
        success: false,
        error: verification.error,
        retryAfterSeconds: verification.retryAfterSeconds,
      };
    }

    await pool.query(
      `UPDATE public.users
       SET totp_enabled = TRUE,
           totp_verified_at = NOW(),
           updated_at = NOW()
       WHERE id = $1`,
      [user.id]
    );

    await grantCurrentSessionStepUp();
    revalidatePath('/admin/profil');
    revalidatePath('/admin/users');

    return { success: true };
  } catch (error) {
    console.error('Error in confirmTotpSetupAction:', error);
    return {
      success: false,
      error: 'Gagal mengaktifkan Google Authenticator. Silakan coba kembali.',
    };
  }
}

export async function disableTotpAction(input: {
  currentPassword: string;
  totpCode: string;
}): Promise<AuthActionResult> {
  const user = await requireRole(['SUPER_ADMIN']);
  const currentPassword = input.currentPassword || '';

  if (!currentPassword) {
    return {
      success: false,
      error: 'Kata sandi saat ini wajib diisi.',
    };
  }

  const clientIp = await getClientIpFromHeaders();
  const rateLimitKey = buildAuthRateLimitKey('totp-setup', clientIp, user.id);
  const rateLimitStatus = getRateLimitStatus(rateLimitKey);
  if (rateLimitStatus.limited) {
    return {
      success: false,
      error: RATE_LIMIT_ERROR_MESSAGE,
      retryAfterSeconds: rateLimitStatus.retryAfterSeconds,
    };
  }

  try {
    const { rows } = await pool.query<{
      password_hash: string;
      totp_enabled: boolean;
    }>(
      `SELECT password_hash, totp_enabled
       FROM public.users
       WHERE id = $1
         AND is_active = TRUE
       LIMIT 1`,
      [user.id]
    );

    const row = rows[0];
    if (!row || !row.totp_enabled) {
      return {
        success: false,
        error: 'Google Authenticator belum aktif pada akun ini.',
      };
    }

    const passwordMatches = await verifyPassword(
      currentPassword,
      row.password_hash
    );
    if (!passwordMatches) {
      recordFailedAttempt(rateLimitKey);
      return {
        success: false,
        error: 'Kata sandi saat ini tidak sesuai.',
      };
    }

    const totpCheck = await verifyUserTotpCode(user.id, input.totpCode);
    if (!totpCheck.valid) {
      return {
        success: false,
        error: totpCheck.error,
        retryAfterSeconds: totpCheck.retryAfterSeconds,
      };
    }

    resetRateLimit(rateLimitKey);

    await pool.query(
      `UPDATE public.users
       SET totp_secret_encrypted = NULL,
           totp_enabled = FALSE,
           totp_verified_at = NULL,
           totp_last_step = NULL,
           totp_failed_attempts = 0,
           totp_locked_until = NULL,
           updated_at = NOW()
       WHERE id = $1`,
      [user.id]
    );

    await clearCurrentSessionStepUp();
    revalidatePath('/admin/profil');
    revalidatePath('/admin/users');

    return { success: true };
  } catch (error) {
    console.error('Error in disableTotpAction:', error);
    return {
      success: false,
      error: 'Gagal menonaktifkan Google Authenticator.',
    };
  }
}

const RESET_EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const RESET_REQUEST_IP_MAX_ATTEMPTS = 15;

export async function requestPasswordResetAction(
  formData: FormData
): Promise<AuthActionResult> {
  const gatewayRole = await resolveTrustedGatewayRole();
  if (!gatewayRole) {
    return {
      success: false,
      error:
        'Permintaan tidak dapat diproses. Silakan buka kembali halaman gerbang masuk sesuai peran akun Anda.',
    };
  }

  const email = ((formData.get('email') as string) || '').trim().toLowerCase();

  if (!email) {
    return {
      success: false,
      error: 'Alamat email wajib diisi.',
    };
  }

  if (!RESET_EMAIL_REGEX.test(email)) {
    return {
      success: false,
      error: 'Format alamat email tidak valid.',
    };
  }

  const clientIp = await getClientIpFromHeaders();
  const perEmailKey = buildAuthRateLimitKey('password-reset', clientIp, email);
  const perIpKey = buildAuthRateLimitKey('password-reset', clientIp, '*');

  const emailLimit = getRateLimitStatus(perEmailKey);
  if (emailLimit.limited) {
    return {
      success: false,
      error: RATE_LIMIT_ERROR_MESSAGE,
      retryAfterSeconds: emailLimit.retryAfterSeconds,
    };
  }

  const ipLimit = getRateLimitStatus(perIpKey, RESET_REQUEST_IP_MAX_ATTEMPTS);
  if (ipLimit.limited) {
    return {
      success: false,
      error: RATE_LIMIT_ERROR_MESSAGE,
      retryAfterSeconds: ipLimit.retryAfterSeconds,
    };
  }

  recordFailedAttempt(perEmailKey);
  recordFailedAttempt(perIpKey);

  try {
    const { rows } = await pool.query<{
      id: number;
      name: string;
      email: string;
      role: UserRole;
      is_active: boolean;
    }>(
      `SELECT id, name, email, role, is_active
       FROM public.users
       WHERE LOWER(email) = LOWER($1)
       LIMIT 1`,
      [email]
    );

    const user = rows[0];
    // Selalu kembalikan sukses generik bila email tidak terdaftar atau beda peran agar akun tidak bocor.
    if (!user || !user.is_active || user.role !== gatewayRole) {
      return { success: true };
    }

    const { rawToken } = await createPasswordResetToken(Number(user.id));
    const resetUrl = await buildPasswordResetUrl(rawToken);

    try {
      await sendPasswordResetEmail({
        to: user.email,
        recipientName: user.name,
        resetUrl,
        expiresInMinutes: PASSWORD_RESET_TOKEN_EXPIRY_MINUTES,
      });
    } catch (mailError) {
      const tokenHash = hashPasswordResetToken(rawToken);
      await pool.query(
        `UPDATE public.password_reset_tokens
         SET used_at = NOW()
         WHERE token_hash = $1`,
        [tokenHash]
      );
      console.error('Error sending password reset email:', mailError);
      return {
        success: false,
        error:
          'Layanan pengiriman email sedang mengalami gangguan. Silakan coba kembali beberapa saat lagi atau hubungi Administrator.',
      };
    }

    return { success: true };
  } catch (error) {
    console.error('Error in requestPasswordResetAction:', error);
    return {
      success: false,
      error:
        'Terjadi gangguan saat memproses permintaan reset kata sandi. Silakan coba kembali.',
    };
  }
}

export async function resetPasswordWithTokenAction(
  formData: FormData
): Promise<AuthActionResult> {
  const rawToken = ((formData.get('token') as string) || '').trim();
  const newPassword = (formData.get('new_password') as string) || '';
  const confirmPassword = (formData.get('confirm_password') as string) || '';

  const clientIp = await getClientIpFromHeaders();
  const rateLimitKey = buildAuthRateLimitKey(
    'password-reset-confirm',
    clientIp,
    'token'
  );
  const rateLimitStatus = getRateLimitStatus(rateLimitKey);
  if (rateLimitStatus.limited) {
    return {
      success: false,
      error: RATE_LIMIT_ERROR_MESSAGE,
      retryAfterSeconds: rateLimitStatus.retryAfterSeconds,
    };
  }

  if (!rawToken || !RAW_RESET_TOKEN_HEX_REGEX.test(rawToken)) {
    recordFailedAttempt(rateLimitKey);
    return {
      success: false,
      error:
        'Tautan atur ulang kata sandi tidak valid. Silakan ajukan permintaan baru.',
    };
  }

  if (!newPassword) {
    return { success: false, error: 'Kata sandi baru wajib diisi.' };
  }

  if (!confirmPassword) {
    return {
      success: false,
      error: 'Konfirmasi kata sandi baru wajib diisi.',
    };
  }

  if (newPassword !== confirmPassword) {
    return {
      success: false,
      error: 'Konfirmasi kata sandi baru tidak cocok.',
    };
  }

  const strength = validatePasswordStrength(newPassword);
  if (!strength.valid) {
    return { success: false, error: strength.error };
  }

  const tokenHash = hashPasswordResetToken(rawToken);
  const client = await pool.connect();
  let resetUserRole: UserRole | null = null;

  try {
    await client.query('BEGIN');

    const { rows } = await client.query<{
      id: number;
      user_id: number;
      expires_at: Date | string;
      used_at: Date | string | null;
      role: UserRole;
      is_active: boolean;
    }>(
      `SELECT
         t.id,
         t.user_id,
         t.expires_at,
         t.used_at,
         u.role,
         u.is_active
       FROM public.password_reset_tokens t
       INNER JOIN public.users u ON u.id = t.user_id
       WHERE t.token_hash = $1
       FOR UPDATE OF t`,
      [tokenHash]
    );

    const tokenRow = rows[0];
    if (!tokenRow || !tokenRow.is_active) {
      await client.query('ROLLBACK');
      recordFailedAttempt(rateLimitKey);
      return {
        success: false,
        error:
          'Tautan atur ulang kata sandi tidak valid. Silakan ajukan permintaan baru.',
      };
    }

    if (tokenRow.used_at) {
      await client.query('ROLLBACK');
      recordFailedAttempt(rateLimitKey);
      return {
        success: false,
        error:
          'Tautan atur ulang kata sandi ini sudah pernah digunakan. Silakan ajukan permintaan baru.',
      };
    }

    const expiresAt =
      tokenRow.expires_at instanceof Date
        ? tokenRow.expires_at
        : new Date(tokenRow.expires_at);
    if (
      Number.isNaN(expiresAt.getTime()) ||
      expiresAt.getTime() <= Date.now()
    ) {
      await client.query('ROLLBACK');
      recordFailedAttempt(rateLimitKey);
      return {
        success: false,
        error:
          'Tautan atur ulang kata sandi telah kedaluwarsa. Silakan ajukan permintaan baru.',
      };
    }

    const userId = Number(tokenRow.user_id);
    resetUserRole = tokenRow.role;
    const reused = await isPasswordReused(userId, newPassword);
    if (reused) {
      await client.query('ROLLBACK');
      return {
        success: false,
        error: REUSED_PASSWORD_ERROR,
      };
    }

    const nextHash = await hashPassword(newPassword);

    await client.query(
      `UPDATE public.users
       SET password_hash = $1,
           password_changed_at = NOW(),
           must_change_password = FALSE,
           updated_at = NOW()
       WHERE id = $2`,
      [nextHash, userId]
    );

    await client.query(
      `INSERT INTO public.password_histories (user_id, password_hash, created_at)
       VALUES ($1, $2, NOW())`,
      [userId, nextHash]
    );

    await client.query(
      `UPDATE public.password_reset_tokens
       SET used_at = NOW()
       WHERE user_id = $1
         AND used_at IS NULL`,
      [userId]
    );

    await client.query(`DELETE FROM public.sessions WHERE user_id = $1`, [
      userId,
    ]);

    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error in resetPasswordWithTokenAction:', error);
    return {
      success: false,
      error: 'Gagal mengatur ulang kata sandi. Silakan coba kembali.',
    };
  } finally {
    client.release();
  }

  resetRateLimit(rateLimitKey);
  if (resetUserRole) {
    redirect(`${getLoginGatewayPath(resetUserRole)}?reset=success`);
  }
  redirect('/');
}
