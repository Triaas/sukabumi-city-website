import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import bcrypt from 'bcryptjs';
import * as OTPAuth from 'otpauth';
import pg from 'pg';
import { expect, test, type Page } from '@playwright/test';
import { getRoleLoginPath } from './helpers/auth-gateways';

const { Pool } = pg;

const TEST_ADMIN_EMAIL = 'e2e.totp.superadmin@sukabumikota.go.id';
const TEST_ADMIN_PASSWORD = 'TotpAdmin123!';
const TEST_TARGET_EMAIL = 'e2e.totp.target@sukabumikota.go.id';
const TEST_TARGET_PASSWORD = 'TotpTarget123!';

// Gunakan sesi kosong agar tidak mengganggu cookie dan status TOTP akun superadmin utama.
test.use({ storageState: { cookies: [], origins: [] } });

function loadEnvLocal(): void {
  const envPath = path.join(process.cwd(), '.env.local');
  if (!fs.existsSync(envPath)) return;

  const content = fs.readFileSync(envPath, 'utf-8');
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    let val = trimmed.slice(eqIdx + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (process.env[key] === undefined) {
      process.env[key] = val;
    }
  }
}

function createPgPool(): pg.Pool {
  const connectionString = process.env.DATABASE_URL?.trim();
  if (connectionString) {
    return new Pool({ connectionString });
  }

  return new Pool({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT) || 5432,
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME || 'db_smi_temp',
  });
}

function generateTotpCode(secretBase32: string): string {
  const totp = new OTPAuth.TOTP({
    algorithm: 'SHA1',
    digits: 6,
    period: 30,
    secret: OTPAuth.Secret.fromBase32(secretBase32),
  });
  return totp.generate();
}

async function loginAsTestAdmin(page: Page): Promise<void> {
  await page.goto(getRoleLoginPath('SUPER_ADMIN'));
  await page.locator('#login-email').fill(TEST_ADMIN_EMAIL);
  await page.locator('#login-password').fill(TEST_ADMIN_PASSWORD);
  await page.getByRole('button', { name: 'Masuk ke Portal' }).click();
  await expect(page).toHaveURL(/\/admin$/);
}

let dbPool: pg.Pool;
let capturedSecretBase32 = '';

test.describe.serial('Google Authenticator (TOTP) Step-Up & Pemulihan CLI', () => {
  test.beforeAll(async () => {
    loadEnvLocal();
    dbPool = createPgPool();

    await dbPool.query(
      `DELETE FROM public.users WHERE LOWER(email) IN (LOWER($1), LOWER($2))`,
      [TEST_ADMIN_EMAIL, TEST_TARGET_EMAIL]
    );

    const adminHash = await bcrypt.hash(TEST_ADMIN_PASSWORD, 10);
    const targetHash = await bcrypt.hash(TEST_TARGET_PASSWORD, 10);

    const adminRes = await dbPool.query<{ id: number }>(
      `INSERT INTO public.users (
         name, email, password_hash, role, is_primary, is_active,
         password_changed_at, must_change_password, totp_enabled
       )
       VALUES ($1, $2, $3, 'SUPER_ADMIN', FALSE, TRUE, NOW(), FALSE, FALSE)
       RETURNING id`,
      ['E2E TOTP Super Admin', TEST_ADMIN_EMAIL, adminHash]
    );

    const targetRes = await dbPool.query<{ id: number }>(
      `INSERT INTO public.users (
         name, email, password_hash, role, is_primary, is_active,
         password_changed_at, must_change_password, totp_enabled
       )
       VALUES ($1, $2, $3, 'REPORTER', FALSE, TRUE, NOW(), FALSE, FALSE)
       RETURNING id`,
      ['E2E TOTP Target', TEST_TARGET_EMAIL, targetHash]
    );

    await dbPool.query(
      `INSERT INTO public.password_histories (user_id, password_hash, created_at)
       VALUES ($1, $2, NOW()), ($3, $4, NOW())`,
      [adminRes.rows[0].id, adminHash, targetRes.rows[0].id, targetHash]
    );
  });

  test.afterAll(async () => {
    if (dbPool) {
      await dbPool.query(
        `DELETE FROM public.users WHERE LOWER(email) IN (LOWER($1), LOWER($2))`,
        [TEST_ADMIN_EMAIL, TEST_TARGET_EMAIL]
      );
      await dbPool.end();
    }
  });

  test('1. Super Admin dapat mengaktifkan Google Authenticator dari halaman profil', async ({
    page,
  }) => {
    await loginAsTestAdmin(page);
    await page.goto('/admin/profil');

    const totpSection = page.locator('#google-authenticator');
    await expect(totpSection).toBeVisible();
    await expect(totpSection.getByText('Belum Aktif')).toBeVisible();

    await totpSection
      .getByRole('button', { name: 'Aktifkan Authenticator' })
      .click();

    await totpSection.locator('#totpSetupPassword').fill('PasswordSalah99!');
    await totpSection
      .getByRole('button', { name: 'Tampilkan QR Code' })
      .click();
    await expect(
      totpSection.getByText('Kata sandi saat ini tidak sesuai.')
    ).toBeVisible();

    await totpSection.locator('#totpSetupPassword').fill(TEST_ADMIN_PASSWORD);
    await totpSection
      .getByRole('button', { name: 'Tampilkan QR Code' })
      .click();

    await expect(
      totpSection.getByAltText('QR Code untuk aplikasi Google Authenticator')
    ).toBeVisible();

    const secretText = (
      await totpSection.locator('code').first().textContent()
    )?.trim();
    expect(secretText).toBeTruthy();
    capturedSecretBase32 = secretText!;

    const validCode = generateTotpCode(capturedSecretBase32);
    await totpSection.locator('#totpConfirmCode').fill(validCode);
    await totpSection
      .getByRole('button', { name: 'Verifikasi & Aktifkan' })
      .click();

    await expect(totpSection.getByText('Aktif', { exact: true })).toBeVisible();
    await expect(
      totpSection.getByText(/Google Authenticator berhasil diaktifkan/i)
    ).toBeVisible();
  });

  test('2. Edit user meminta kode 6 digit di sesi baru, lalu reset sandi lolos dalam jeda 10 menit', async ({
    page,
  }) => {
    expect(capturedSecretBase32).toBeTruthy();

    // Reset last_step agar uji berikutnya tidak terbentur anti-replay pada jendela 30 detik yang sama.
    await dbPool.query(
      `UPDATE public.users
       SET totp_last_step = NULL, totp_failed_attempts = 0, totp_locked_until = NULL
       WHERE LOWER(email) = LOWER($1)`,
      [TEST_ADMIN_EMAIL]
    );

    await loginAsTestAdmin(page);
    await page.goto('/admin/users');

    const searchInput = page.getByLabel('Cari nama atau email');
    await searchInput.fill(TEST_TARGET_EMAIL);

    const targetRow = page.locator('tr', { hasText: TEST_TARGET_EMAIL }).first();
    await expect(targetRow).toBeVisible();
    await targetRow.getByRole('button', { name: /Edit akun/i }).click();

    const editNameInput = page.locator('#edit-user-name');
    await editNameInput.fill('E2E TOTP Target Diubah');
    await page.getByRole('button', { name: 'Simpan Perubahan' }).click();

    const stepUpDialog = page.getByRole('dialog', {
      name: 'Verifikasi Google Authenticator',
    });
    await expect(stepUpDialog).toBeVisible();

    // Uji kode salah terlebih dahulu.
    await stepUpDialog.locator('#totp-step-up-code').fill('000000');
    await stepUpDialog
      .getByRole('button', { name: 'Verifikasi & Lanjutkan' })
      .click();
    await expect(
      stepUpDialog.getByText(/Kode Google Authenticator tidak sesuai/i)
    ).toBeVisible();

    // Masukkan kode 6 digit valid dari otpauth.
    const validCode = generateTotpCode(capturedSecretBase32);
    await stepUpDialog.locator('#totp-step-up-code').fill(validCode);
    await stepUpDialog
      .getByRole('button', { name: 'Verifikasi & Lanjutkan' })
      .click();

    await expect(stepUpDialog).toBeHidden();
    await expect(
      page.getByText('E2E TOTP Target Diubah', { exact: true })
    ).toBeVisible();
    await expect(
      page
        .locator('[role="status"]')
        .filter({ hasText: /Authenticator aktif/i })
        .filter({ hasText: /\d{2}:\d{2}/ })
    ).toBeVisible();

    // Dalam masa jeda 10 menit, reset sandi langsung lolos tanpa modal kode 6 digit.
    const updatedRow = page.locator('tr', { hasText: TEST_TARGET_EMAIL }).first();
    await updatedRow.getByRole('button', { name: /Reset sandi akun/i }).click();
    await page.locator('#reset-user-password').fill('BaruReset123!');
    await page
      .getByRole('button', { name: 'Reset Kata Sandi', exact: true })
      .click();
    await page
      .getByRole('button', { name: 'Ya, Reset Kata Sandi', exact: true })
      .click();

    await expect(stepUpDialog).toBeHidden();
    await expect(page.getByText(/berhasil direset/i).first()).toBeVisible();
  });

  test('3. Pemulihan darurat via CLI reset:totp mencabut sesi dan menonaktifkan authenticator', async ({
    page,
  }) => {
    await loginAsTestAdmin(page);
    await page.goto('/admin/profil');
    await expect(
      page.locator('#google-authenticator').getByText('Aktif', { exact: true })
    ).toBeVisible();

    const output = execFileSync(
      process.execPath,
      ['--experimental-strip-types', 'scripts/reset-totp.ts', TEST_ADMIN_EMAIL],
      {
        cwd: process.cwd(),
        encoding: 'utf-8',
      }
    );
    expect(output).toContain('Google Authenticator berhasil direset.');

    // Sesi lama harus otomatis ditolak dengan status 404.
    const revokedRes = await page.goto('/admin/users');
    expect(revokedRes?.status()).toBe(404);
    await expect(
      page.getByRole('heading', { name: 'Halaman Tidak Ditemukan' })
    ).toBeVisible();

    // Setelah login ulang, status authenticator kembali Belum Aktif.
    await loginAsTestAdmin(page);
    await page.goto('/admin/profil');
    await expect(
      page.locator('#google-authenticator').getByText('Belum Aktif')
    ).toBeVisible();
  });
});
