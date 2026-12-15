import crypto from 'crypto'
import fs from 'fs'
import path from 'path'
import bcrypt from 'bcryptjs'
import pg from 'pg'
import { test, expect } from '@playwright/test'
import {
  escapeRegExp,
  getRoleForgotPasswordPath,
  getRoleLoginPath,
} from './helpers/auth-gateways'

const { Pool } = pg
const RESET_TEST_EMAIL = 'e2e.reset.tester@sukabumikota.go.id'
const INITIAL_PASSWORD = 'InitialReset123!'
const NEW_PASSWORD = 'UpdatedReset456!'

// Gunakan sesi kosong agar seluruh skenario menguji alur publik lupa dan reset kata sandi.
test.use({ storageState: { cookies: [], origins: [] } })

function loadEnvLocal(): void {
  const envPath = path.join(process.cwd(), '.env.local')
  if (!fs.existsSync(envPath)) return

  const content = fs.readFileSync(envPath, 'utf-8')
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const eqIdx = trimmed.indexOf('=')
    if (eqIdx === -1) continue
    const key = trimmed.slice(0, eqIdx).trim()
    let val = trimmed.slice(eqIdx + 1).trim()
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1)
    }
    if (process.env[key] === undefined) {
      process.env[key] = val
    }
  }
}

function createPgPool(): pg.Pool {
  const connectionString = process.env.DATABASE_URL?.trim()
  if (connectionString) {
    return new Pool({ connectionString })
  }

  return new Pool({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT) || 5432,
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME || 'db_smi_temp',
  })
}

let dbPool: pg.Pool
let testUserId: number

test.describe('Alur Reset Kata Sandi Mandiri', () => {
  test.beforeAll(async () => {
    loadEnvLocal()
    dbPool = createPgPool()

    await dbPool.query(`DELETE FROM public.users WHERE LOWER(email) = LOWER($1)`, [
      RESET_TEST_EMAIL,
    ])

    const initialHash = await bcrypt.hash(INITIAL_PASSWORD, 10)
    const inserted = await dbPool.query<{ id: number }>(
      `INSERT INTO public.users (
         name,
         email,
         password_hash,
         role,
         is_primary,
         is_active,
         password_changed_at,
         must_change_password
       )
       VALUES ($1, $2, $3, 'ADMIN_BERITA', FALSE, TRUE, NOW(), FALSE)
       RETURNING id`,
      ['E2E Reset Tester', RESET_TEST_EMAIL, initialHash]
    )

    testUserId = Number(inserted.rows[0].id)
    await dbPool.query(
      `INSERT INTO public.password_histories (user_id, password_hash, created_at)
       VALUES ($1, $2, NOW())`,
      [testUserId, initialHash]
    )
  })

  test.afterAll(async () => {
    if (dbPool) {
      await dbPool.query(
        `DELETE FROM public.users WHERE LOWER(email) = LOWER($1)`,
        [RESET_TEST_EMAIL]
      )
      await dbPool.end()
    }
  })

  test('pengguna dapat mengajukan reset, mengganti kata sandi, dan masuk kembali tanpa error', async ({
    page,
  }) => {
    const consoleErrors: string[] = []
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text())
      }
    })

    const adminBeritaLoginPath = getRoleLoginPath('ADMIN_BERITA')
    const adminBeritaForgotPath = getRoleForgotPasswordPath('ADMIN_BERITA')

    // 1. Dari halaman login Admin Berita klik "Lupa kata sandi?"
    await page.goto(adminBeritaLoginPath)
    const forgotLink = page.getByRole('link', { name: 'Lupa kata sandi?' })
    await expect(forgotLink).toBeVisible()
    await forgotLink.click()
    await expect(page).toHaveURL(
      new RegExp(`${escapeRegExp(adminBeritaForgotPath)}$`)
    )

    // 2. Validasi form kosong dan format email tidak valid
    await page.getByRole('button', { name: 'Kirim Tautan Atur Ulang' }).click()
    await expect(page.locator('main [role="alert"]')).toContainText(
      'Alamat email wajib diisi.'
    )

    await page.getByLabel('Alamat Email Terdaftar').fill('bukan-email')
    await page.getByRole('button', { name: 'Kirim Tautan Atur Ulang' }).click()
    await expect(page.locator('main [role="alert"]')).toContainText(
      'Format alamat email tidak valid.'
    )

    // 3. Ajukan permintaan reset untuk akun uji
    await page.getByLabel('Alamat Email Terdaftar').fill(RESET_TEST_EMAIL)
    await page.getByRole('button', { name: 'Kirim Tautan Atur Ulang' }).click()

    await expect(page.locator('main [role="status"]')).toContainText(
      'Permintaan Reset Telah Diproses'
    )

    // Pastikan token hash tersimpan di DB
    const tokenRows = await dbPool.query<{ id: number }>(
      `SELECT id FROM public.password_reset_tokens
       WHERE user_id = $1 AND used_at IS NULL`,
      [testUserId]
    )
    expect(tokenRows.rows.length).toBe(1)

    // 4. Token tidak valid atau kosong ditolak tanpa membocorkan gerbang rahasia
    await page.goto('/reset-sandi?token=token-tidak-valid')
    await expect(page.locator('main [role="alert"]')).toContainText(
      'Tautan Tidak Valid'
    )
    await expect(
      page.getByRole('link', { name: 'Kembali ke Beranda' })
    ).toBeVisible()

    // 5. Siapkan token mentah yang diketahui hash-nya untuk menguji form /reset-sandi
    const rawToken = crypto.randomBytes(32).toString('hex')
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex')
    await dbPool.query(
      `INSERT INTO public.password_reset_tokens (user_id, token_hash, expires_at)
       VALUES ($1, $2, NOW() + INTERVAL '30 minutes')`,
      [testUserId, tokenHash]
    )

    await page.goto(`/reset-sandi?token=${rawToken}`)
    await expect(page.getByText(RESET_TEST_EMAIL)).toBeVisible()

    // Uji tombol toggle tampil/sembunyikan kata sandi
    const newPasswordInput = page.getByLabel('Kata Sandi Baru', { exact: true })
    await expect(newPasswordInput).toHaveAttribute('type', 'password')
    await page
      .getByRole('button', { name: 'Tampilkan kata sandi baru' })
      .click()
    await expect(newPasswordInput).toHaveAttribute('type', 'text')
    await page
      .getByRole('button', { name: 'Sembunyikan kata sandi baru' })
      .click()
    await expect(newPasswordInput).toHaveAttribute('type', 'password')

    // 6. Tolak kata sandi yang sama dengan sandi lama tanpa menghanguskan token
    await newPasswordInput.fill(INITIAL_PASSWORD)
    await page
      .getByLabel('Konfirmasi Kata Sandi Baru', { exact: true })
      .fill(INITIAL_PASSWORD)
    await page.getByRole('button', { name: 'Simpan Kata Sandi Baru' }).click()
    await expect(page.locator('main [role="alert"]')).toContainText(
      'tidak boleh sama dengan kata sandi yang pernah digunakan'
    )

    // 7. Simpan kata sandi baru yang valid -> redirect ke gerbang Admin Berita?reset=success
    await newPasswordInput.fill(NEW_PASSWORD)
    await page
      .getByLabel('Konfirmasi Kata Sandi Baru', { exact: true })
      .fill(NEW_PASSWORD)
    await page.getByRole('button', { name: 'Simpan Kata Sandi Baru' }).click()

    await expect(page).toHaveURL(
      new RegExp(`${escapeRegExp(adminBeritaLoginPath)}\\?reset=success$`)
    )
    await expect(page.locator('main [role="status"]')).toContainText(
      'Kata sandi berhasil diperbarui.'
    )

    // 8. Token yang sudah dipakai harus ditolak jika dibuka ulang
    await page.goto(`/reset-sandi?token=${rawToken}`)
    await expect(page.locator('main [role="alert"]')).toContainText(
      'Tautan Sudah Pernah Digunakan'
    )

    // 9. Login memakai kata sandi baru berhasil masuk ke dashboard melalui gerbang Admin Berita
    await page.goto(adminBeritaLoginPath)
    await page.getByLabel('Alamat Email').fill(RESET_TEST_EMAIL)
    await page.getByLabel('Kata Sandi', { exact: true }).fill(NEW_PASSWORD)
    await page.getByRole('button', { name: 'Masuk ke Portal' }).click()
    await expect(page).toHaveURL(/\/admin/)

    expect(consoleErrors).toEqual([])
  })

  test('halaman gerbang login, lupa-sandi, reset-sandi, dan 404 bebas horizontal overflow pada layar ponsel', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 812 })

    const routes = [
      getRoleLoginPath('SUPER_ADMIN'),
      getRoleLoginPath('ADMIN_BERITA'),
      getRoleLoginPath('REPORTER'),
      getRoleForgotPasswordPath('ADMIN_BERITA'),
      '/reset-sandi',
      '/login',
    ]

    for (const route of routes) {
      await page.goto(route)
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth
      )
      expect(overflow, `Overflow horizontal terdeteksi pada ${route}`).toBe(
        false
      )
    }
  })
})
