import fs from 'fs'
import path from 'path'
import bcrypt from 'bcryptjs'
import pg from 'pg'
import { test, expect } from '@playwright/test'
import {
  escapeRegExp,
  getRoleLoginPath,
} from './helpers/auth-gateways'

const { Pool } = pg
const E2E_TEST_EMAIL = 'e2e.tester@sukabumikota.go.id'
const E2E_TEMP_SUPERADMIN_EMAIL = 'e2e.rbac.superadmin@sukabumikota.go.id'
const E2E_TEMP_SUPERADMIN_PASSWORD = 'TempSuperAdmin123!'

// Gunakan sesi kosong agar seluruh skenario menguji gerbang autentikasi dari awal.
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

const LOCAL_DB_HOSTS = new Set(['localhost', '127.0.0.1', '::1'])

function isLocalHost(host: string): boolean {
  const normalized = host.trim().toLowerCase().replace(/^\[|\]$/g, '')
  return LOCAL_DB_HOSTS.has(normalized)
}

function shouldUseSslForConnectionString(connectionString: string): boolean {
  try {
    const parsed = new URL(connectionString)
    const sslMode = parsed.searchParams.get('sslmode')?.toLowerCase()
    if (sslMode === 'disable') return false
    if (sslMode && sslMode !== 'prefer' && sslMode !== 'allow') return true
    return !isLocalHost(parsed.hostname)
  } catch {
    return true
  }
}

function createPgPool(): pg.Pool {
  const connectionString = process.env.DATABASE_URL?.trim()
  if (connectionString) {
    const useSsl = shouldUseSslForConnectionString(connectionString)
    return new Pool({
      connectionString,
      ...(useSsl ? { ssl: { rejectUnauthorized: false } } : {}),
    })
  }

  const host = process.env.DB_HOST || 'localhost'
  const useSsl = !isLocalHost(host)
  return new Pool({
    host,
    port: Number(process.env.DB_PORT) || 5432,
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME || 'db_smi_temp',
    ...(useSsl ? { ssl: { rejectUnauthorized: false } } : {}),
  })
}

async function cleanupE2eUser(): Promise<void> {
  loadEnvLocal()
  const pool = createPgPool()

  try {
    await pool.query(
      `DELETE FROM public.users WHERE LOWER(email) IN (LOWER($1), LOWER($2))`,
      [E2E_TEST_EMAIL, E2E_TEMP_SUPERADMIN_EMAIL]
    )
  } finally {
    await pool.end()
  }
}

async function createTempSuperAdminWithoutTotp(): Promise<void> {
  loadEnvLocal()
  const pool = createPgPool()

  try {
    const hash = await bcrypt.hash(E2E_TEMP_SUPERADMIN_PASSWORD, 10)
    await pool.query(
      `INSERT INTO public.users (
         name,
         email,
         password_hash,
         role,
         is_primary,
         is_active,
         password_changed_at,
         must_change_password,
         totp_enabled
       )
       VALUES ($1, $2, $3, 'SUPER_ADMIN', FALSE, TRUE, NOW(), FALSE, FALSE)`,
      ['Super Admin Uji E2E', E2E_TEMP_SUPERADMIN_EMAIL, hash]
    )
  } finally {
    await pool.end()
  }
}

test.describe('Autentikasi, RBAC, Wajib Ganti Sandi, dan Manajemen User', () => {
  test.beforeAll(async () => {
    await cleanupE2eUser()
  })

  test.afterAll(async () => {
    await cleanupE2eUser()
  })

  test('1. Akses tanpa sesi ke /admin, /reporter, /login, /lupa-sandi, dan /portal-gate mengembalikan 404', async ({
    page,
  }) => {
    for (const blockedRoute of [
      '/admin',
      '/reporter',
      '/login',
      '/lupa-sandi',
      '/portal-gate/super-admin',
    ]) {
      const res = await page.goto(blockedRoute)
      expect(res?.status(), `Status HTTP untuk ${blockedRoute}`).toBe(404)
      await expect(
        page.getByRole('heading', { name: 'Halaman Tidak Ditemukan' })
      ).toBeVisible()
    }
  })

  test('1b. Login lintas gerbang peran ditolak dengan pesan generik', async ({
    page,
  }) => {
    await page.goto(getRoleLoginPath('SUPER_ADMIN'))
    await page.locator('#login-email').fill('adminberita@sukabumikota.go.id')
    await page.locator('#login-password').fill('BeritaSukabumi123!')
    await page.getByRole('button', { name: 'Masuk ke Portal' }).click()
    await expect(page.locator('main [role="alert"]')).toContainText(
      'Email atau kata sandi salah'
    )

    await page.goto(getRoleLoginPath('ADMIN_BERITA'))
    await page.locator('#login-email').fill('reporter@sukabumikota.go.id')
    await page.locator('#login-password').fill('ReporterSukabumi123!')
    await page.getByRole('button', { name: 'Masuk ke Portal' }).click()
    await expect(page.locator('main [role="alert"]')).toContainText(
      'Email atau kata sandi salah'
    )

    await page.goto(getRoleLoginPath('REPORTER'))
    await page.locator('#login-email').fill('superadmin@sukabumikota.go.id')
    await page.locator('#login-password').fill('AdminSukabumi123!')
    await page.getByRole('button', { name: 'Masuk ke Portal' }).click()
    await expect(page.locator('main [role="alert"]')).toContainText(
      'Email atau kata sandi salah'
    )

    await page.goto(getRoleLoginPath('ADMIN_PENGUMUMAN'))
    await page.locator('#login-email').fill('adminberita@sukabumikota.go.id')
    await page.locator('#login-password').fill('BeritaSukabumi123!')
    await page.getByRole('button', { name: 'Masuk ke Portal' }).click()
    await expect(page.locator('main [role="alert"]')).toContainText(
      'Email atau kata sandi salah'
    )
  })

  test('2. ADMIN_BERITA dapat membuka /admin/berita tetapi ditolak dari /admin/pengaturan dan /admin/users', async ({
    page,
  }) => {
    const adminBeritaLoginPath = getRoleLoginPath('ADMIN_BERITA')
    await page.goto(adminBeritaLoginPath)
    await expect(
      page.getByRole('heading', { name: 'Masuk Portal Admin Berita' })
    ).toBeVisible()
    await page.locator('#login-email').fill('adminberita@sukabumikota.go.id')
    await page.locator('#login-password').fill('BeritaSukabumi123!')
    await page.getByRole('button', { name: 'Masuk ke Portal' }).click()

    await expect(page).toHaveURL(/\/admin$/)

    await page.goto('/admin/berita')
    await expect(page).toHaveURL(/\/admin\/berita$/)

    await page.goto('/admin/pengaturan')
    await expect(page).toHaveURL(/\/admin\/berita$/)

    await page.goto('/admin/users')
    await expect(page).toHaveURL(/\/admin\/berita$/)

    // Keluar harus kembali ke gerbang login ADMIN_BERITA.
    await page.locator('aside button[aria-haspopup="menu"]').click()
    await page.getByRole('menuitem', { name: 'Keluar' }).click()
    await page.getByRole('button', { name: 'Ya, Keluar' }).click()
    await expect(page).toHaveURL(
      new RegExp(`${escapeRegExp(adminBeritaLoginPath)}(\\?.*)?$`)
    )
  })

  test('2b. ADMIN_PENGUMUMAN hanya dapat mengakses tab Pengumuman, Transparansi Dokumen, dan Edit Profil', async ({
    page,
  }) => {
    const adminPengumumanLoginPath = getRoleLoginPath('ADMIN_PENGUMUMAN')
    await page.goto(adminPengumumanLoginPath)
    await expect(
      page.getByRole('heading', { name: 'Masuk Portal Admin Pengumuman' })
    ).toBeVisible()
    await page
      .locator('#login-email')
      .fill('adminpengumuman@sukabumikota.go.id')
    await page.locator('#login-password').fill('PengumumanSukabumi123!')
    await page.getByRole('button', { name: 'Masuk ke Portal' }).click()

    await expect(page).toHaveURL(/\/admin\/pengumuman$/)

    // Sidebar hanya menampilkan 2 tab: Pengumuman dan Transparansi Dokumen.
    const sidebarLinks = page.locator('aside nav a')
    await expect(sidebarLinks).toHaveCount(2)
    await expect(
      page.locator('aside nav a', { hasText: 'Pengumuman' })
    ).toBeVisible()
    await expect(
      page.locator('aside nav a', { hasText: 'Transparansi Dokumen' })
    ).toBeVisible()

    // Akses ke Transparansi Dokumen dan Edit Profil diizinkan.
    await page.goto('/admin/transparansi')
    await expect(page).toHaveURL(/\/admin\/transparansi$/)

    await page.goto('/admin/profil')
    await expect(page).toHaveURL(/\/admin\/profil$/)

    // Seluruh rute admin/reporter lainnya wajib dialihkan ke /admin/pengumuman.
    for (const blockedPath of [
      '/admin',
      '/admin/berita',
      '/admin/banner',
      '/admin/pengaturan',
      '/admin/users',
      '/reporter/berita',
    ]) {
      await page.goto(blockedPath)
      await expect(
        page,
        `Rute ${blockedPath} harus dialihkan ke /admin/pengumuman`
      ).toHaveURL(/\/admin\/pengumuman$/)
    }

    // Keluar harus kembali ke gerbang login ADMIN_PENGUMUMAN.
    await page.locator('aside button[aria-haspopup="menu"]').click()
    await page.getByRole('menuitem', { name: 'Keluar' }).click()
    await page.getByRole('button', { name: 'Ya, Keluar' }).click()
    await expect(page).toHaveURL(
      new RegExp(`${escapeRegExp(adminPengumumanLoginPath)}(\\?.*)?$`)
    )
  })

  test('3. REPORTER diarahkan ke /reporter/berita dan ditolak saat mencoba membuka /admin', async ({
    page,
  }) => {
    const reporterLoginPath = getRoleLoginPath('REPORTER')
    await page.goto(reporterLoginPath)
    await expect(
      page.getByRole('heading', { name: 'Masuk Portal Reporter' })
    ).toBeVisible()
    await page.locator('#login-email').fill('reporter@sukabumikota.go.id')
    await page.locator('#login-password').fill('ReporterSukabumi123!')
    await page.getByRole('button', { name: 'Masuk ke Portal' }).click()

    await expect(page).toHaveURL(/\/reporter\/berita$/)

    await page.goto('/admin')
    await expect(page).toHaveURL(/\/reporter\/berita$/)
  })

  test('4. SUPER_ADMIN membuat user baru, user wajib ganti sandi, tolak sandi sama, dan masuk ke dashboard setelah ganti sandi', async ({
    page,
  }) => {
    await cleanupE2eUser()
    await createTempSuperAdminWithoutTotp()
    const superAdminLoginPath = getRoleLoginPath('SUPER_ADMIN')
    const adminBeritaLoginPath = getRoleLoginPath('ADMIN_BERITA')

    try {
      await page.goto(superAdminLoginPath)
      await page.locator('#login-email').fill(E2E_TEMP_SUPERADMIN_EMAIL)
      await page.locator('#login-password').fill(E2E_TEMP_SUPERADMIN_PASSWORD)
      await page.getByRole('button', { name: 'Masuk ke Portal' }).click()
      await expect(page).toHaveURL(/\/admin$/)

      await page.goto('/admin/users')
      await expect(
        page.getByRole('heading', { name: 'Manajemen User' })
      ).toBeVisible()

      await page.getByRole('button', { name: 'Tambah User Baru' }).click()

      const createDialog = page.getByRole('dialog', {
        name: 'Tambah User Baru',
      })
      await expect(createDialog).toBeVisible()

      await createDialog.locator('#create-user-name').fill('Staf Uji E2E')
      await createDialog.locator('#create-user-email').fill(E2E_TEST_EMAIL)
      await createDialog.locator('#create-user-role').click()
      await createDialog
        .getByRole('option', { name: 'Admin Berita' })
        .click()
      await createDialog
        .locator('#create-user-password')
        .fill('SandiSementara123!')
      await createDialog.getByRole('button', { name: 'Simpan Akun' }).click()

      const createdDialog = page.getByRole('dialog', {
        name: 'Akun Baru Berhasil Dibuat',
      })
      await expect(createdDialog).toBeVisible()
      await expect(createdDialog).toContainText(adminBeritaLoginPath)
      await expect(
        createdDialog.getByRole('button', { name: 'Salin Info Login' })
      ).toBeVisible()
      await expect(async () => {
        if (await createdDialog.isVisible()) {
          await createdDialog.getByRole('button', { name: 'Selesai' }).click()
        }
        await expect(createdDialog).toBeHidden({ timeout: 2000 })
      }).toPass({ timeout: 10000 })

      await expect(page.getByText(E2E_TEST_EMAIL)).toBeVisible()

      // Keluar dari sesi Super Admin (kembali ke gerbang SUPER_ADMIN), lalu masuk sebagai akun ADMIN_BERITA baru di gerbangnya.
      await page.locator('aside button[aria-haspopup="menu"]').click()
      await page.getByRole('menuitem', { name: 'Keluar' }).click()
      await page.getByRole('button', { name: 'Ya, Keluar' }).click()
      await expect(page).toHaveURL(
        new RegExp(`${escapeRegExp(superAdminLoginPath)}(\\?.*)?$`)
      )

      await page.goto(adminBeritaLoginPath)
      await page.locator('#login-email').fill(E2E_TEST_EMAIL)
      await page.locator('#login-password').fill('SandiSementara123!')
      await page.getByRole('button', { name: 'Masuk ke Portal' }).click()

      await expect(page).toHaveURL(/\/ganti-sandi-wajib$/)
      await expect(
        page.getByRole('heading', { name: 'Perbarui Kata Sandi' })
      ).toBeVisible()

      // Uji penolakan saat sandi baru sama dengan sandi sementara.
      await page
        .locator('#force-current-password')
        .fill('SandiSementara123!')
      await page.locator('#force-new-password').fill('SandiSementara123!')
      await page
        .locator('#force-confirm-password')
        .fill('SandiSementara123!')
      await page
        .getByRole('button', { name: 'Simpan Kata Sandi Baru' })
        .click()

      await expect(page.locator('form [role="alert"]')).toContainText(
        /tidak boleh sama dengan kata sandi yang pernah digunakan/i
      )
      await expect(page).toHaveURL(/\/ganti-sandi-wajib$/)

      // Ganti dengan sandi baru yang memenuhi kebijakan.
      await page
        .locator('#force-current-password')
        .fill('SandiSementara123!')
      await page.locator('#force-new-password').fill('SandiBaruValid456!')
      await page
        .locator('#force-confirm-password')
        .fill('SandiBaruValid456!')
      await page
        .getByRole('button', { name: 'Simpan Kata Sandi Baru' })
        .click()

      await expect(page).toHaveURL(/\/admin$/)
    } finally {
      await cleanupE2eUser()
    }
  })
})
