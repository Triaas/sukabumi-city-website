import fs from 'fs'
import path from 'path'
import pg from 'pg'
import { test, expect } from '@playwright/test'
import {
  escapeRegExp,
  getRoleLoginPath,
} from './helpers/auth-gateways'

const { Pool } = pg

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
  loadEnvLocal()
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

function parseCountdownToSeconds(text: string): number {
  const match = text.match(/(\d{2}):(\d{2})/)
  if (!match) {
    throw new Error(`Format hitung mundur MM:SS tidak ditemukan pada teks: "${text}"`)
  }
  return Number(match[1]) * 60 + Number(match[2])
}

async function createPublishedTestNews(
  pool: pg.Pool,
  params: {
    title: string
    slug: string
    categoryIds: number[]
  }
): Promise<{ id: number; uuid: string }> {
  const primaryCategoryId = params.categoryIds[0] ?? null
  const inserted = await pool.query<{ id: number; uuid: string }>(
    `INSERT INTO public.berita (
       title,
       slug,
       content,
       image_url,
       caption,
       source_credit,
       category_id,
       author_name,
       author_role,
       status,
       was_published,
       published_at,
       created_at,
       updated_at
     )
     VALUES (
       $1,
       $2,
       '<p>Konten berita uji otomatis E2E untuk verifikasi manajemen kategori.</p>',
       '/images/placeholder.jpg',
       'Caption foto uji E2E',
       'Diskominfo Uji E2E',
       $3,
       'Super Admin',
       'SUPER_ADMIN',
       'PUBLISHED',
       TRUE,
       NOW(),
       NOW(),
       NOW()
     )
     RETURNING id, uuid`,
    [params.title, params.slug, primaryCategoryId]
  )

  const id = Number(inserted.rows[0].id)
  const uuid = String(inserted.rows[0].uuid)

  for (let i = 0; i < params.categoryIds.length; i += 1) {
    await pool.query(
      `INSERT INTO public.berita_categories (berita_id, category_id, position)
       VALUES ($1, $2, $3)
       ON CONFLICT (berita_id, category_id) DO UPDATE SET position = EXCLUDED.position`,
      [id, params.categoryIds[i], i]
    )
  }

  return { id, uuid }
}

// ============================================================================
// 1. SKENARIO LOGIN RATE LIMIT COUNTDOWN (Sesi Tanpa Login)
// ============================================================================
test.describe('1. Login Rate Limit Countdown', () => {
  test.use({ storageState: { cookies: [], origins: [] } })

  test('6 kali gagal login menampilkan hitung mundur MM:SS yang berkurang dan hilang saat email diubah', async ({
    page,
  }) => {
    const uniqueEmail = `ratelimit-test-${Date.now()}@sukabumikota.go.id`

    await page.goto(getRoleLoginPath('SUPER_ADMIN'))
    await expect(
      page.getByRole('heading', { name: 'Masuk Portal', exact: true })
    ).toBeVisible()

    const emailInput = page.locator('#login-email')
    const passwordInput = page.locator('#login-password')
    const submitBtn = page.getByRole('button', { name: /Masuk ke Portal/i })
    const alertBox = page.locator('[role="alert"][aria-live="polite"]')

    await emailInput.fill(uniqueEmail)
    await passwordInput.fill('SandiSalahE2E123!')

    for (let attempt = 1; attempt <= 6; attempt += 1) {
      await submitBtn.click()
      await expect(submitBtn).toBeEnabled({ timeout: 15_000 })
      await expect(alertBox).toBeVisible({ timeout: 10_000 })
    }

    await expect(alertBox).toContainText(
      /Terlalu banyak percobaan gagal\. Silakan coba lagi dalam\s+\d{2}:\d{2}\./
    )

    const initialText = (await alertBox.textContent()) ?? ''
    const secondsBefore = parseCountdownToSeconds(initialText)
    expect(secondsBefore).toBeGreaterThan(0)

    await page.waitForTimeout(2_200)

    const updatedText = (await alertBox.textContent()) ?? ''
    const secondsAfter = parseCountdownToSeconds(updatedText)
    expect(secondsAfter).toBeLessThan(secondsBefore)

    // Ubah isi email -> pesan error & timer langsung hilang
    await emailInput.fill(`email-lain-${Date.now()}@sukabumikota.go.id`)
    await expect(alertBox).toBeHidden()
  })
})

// ============================================================================
// 2. SKENARIO MANAJEMEN KATEGORI (AUTO-DRAF & PINDAHKAN + HAPUS)
// ============================================================================
test.describe('2. Manajemen Kategori (Auto-Draf & Multi-Select Pindahkan + Hapus)', () => {
  const shortId = String(Date.now()).slice(-6)
  const catAutoDraftName = `E2E-AD-${shortId}`
  const catOtherName = `E2E-OT-${shortId}`
  const catMultiName = `E2E-MH-${shortId}`

  const createdNewsIds: number[] = []
  const createdCategoryNames: string[] = [
    catAutoDraftName,
    catOtherName,
    catMultiName,
  ]

  async function cleanupCategoryTestData(): Promise<void> {
    const pool = createPgPool()
    try {
      if (createdNewsIds.length > 0) {
        await pool.query('DELETE FROM public.berita WHERE id = ANY($1::int[])', [
          createdNewsIds,
        ])
      }
      await pool.query(
        'DELETE FROM public.categories WHERE name = ANY($1::text[])',
        [createdCategoryNames]
      )
    } finally {
      await pool.end()
    }
  }

  test.afterAll(async () => {
    await cleanupCategoryTestData()
  })

  test('Kasus A (Hapus & Auto-Draf) dan Kasus B (Multi-Select Pindahkan & Hapus)', async ({
    page,
  }) => {
    test.setTimeout(90_000)

    const pool = createPgPool()
    try {
      // Pastikan halaman kategori dapat diakses oleh SUPER_ADMIN
      await page.goto('/admin/berita/kategori')
      await expect(
        page.getByRole('heading', { name: 'Manajemen Kategori Berita' })
      ).toBeVisible()

      // Helper membuat kategori lewat UI
      const createCategoryViaUi = async (name: string) => {
        await page.getByRole('button', { name: 'Tambah Kategori' }).click()
        const input = page.locator('#category-name-input')
        await expect(input).toBeVisible()
        await input.fill(name)
        await page.getByRole('button', { name: 'Simpan Kategori' }).click()
        await expect(input).toBeHidden({ timeout: 10_000 })
        await expect(
          page.locator('tbody tr', { hasText: name })
        ).toBeVisible({ timeout: 10_000 })
      }

      // ------------------------------------------------------------------
      // KASUS A: Hapus Kategori & Jadikan Berita Draf
      // ------------------------------------------------------------------
      await createCategoryViaUi(catAutoDraftName)
      await createCategoryViaUi(catOtherName)

      const catRows = await pool.query<{ id: number; name: string }>(
        'SELECT id, name FROM public.categories WHERE name = ANY($1::text[])',
        [[catAutoDraftName, catOtherName]]
      )
      const catAutoDraftId = Number(
        catRows.rows.find((r) => r.name === catAutoDraftName)?.id
      )
      const catOtherId = Number(
        catRows.rows.find((r) => r.name === catOtherName)?.id
      )
      expect(catAutoDraftId).toBeGreaterThan(0)
      expect(catOtherId).toBeGreaterThan(0)

      const berita1Title = `E2E AutoDraf Tunggal ${shortId}`
      const berita2Title = `E2E AutoDraf Ganda ${shortId}`

      const berita1 = await createPublishedTestNews(pool, {
        title: berita1Title,
        slug: `e2e-autodraf-tunggal-${shortId}`,
        categoryIds: [catAutoDraftId],
      })
      createdNewsIds.push(berita1.id)

      const berita2 = await createPublishedTestNews(pool, {
        title: berita2Title,
        slug: `e2e-autodraf-ganda-${shortId}`,
        categoryIds: [catAutoDraftId, catOtherId],
      })
      createdNewsIds.push(berita2.id)

      await page.reload()
      const catAutoDraftRow = page.locator('tbody tr', {
        hasText: catAutoDraftName,
      })
      await expect(catAutoDraftRow).toBeVisible()
      await catAutoDraftRow
        .getByRole('button', {
          name: `Kelola berita terkait kategori ${catAutoDraftName}`,
        })
        .click()

      const inspectDialog = page.getByRole('dialog')
      await expect(inspectDialog).toBeVisible()
      await expect(inspectDialog).toContainText(berita1Title)
      await expect(inspectDialog).toContainText(berita2Title)

      // Klik Hapus Kategori & Jadikan Draf lalu konfirmasi
      await inspectDialog
        .getByRole('button', { name: 'Hapus Kategori & Jadikan Draf' })
        .click()
      await expect(inspectDialog).toContainText(
        new RegExp(`Konfirmasi hapus kategori ["“]${catAutoDraftName}["”]\\?`)
      )
      await inspectDialog
        .getByRole('button', { name: 'Ya, Hapus & Jadikan Draf' })
        .click()

      await expect(inspectDialog).toBeHidden({ timeout: 15_000 })
      await expect(page.getByRole('status')).toContainText(
        new RegExp(`Kategori "${catAutoDraftName}" dihapus`, 'i')
      )
      await expect(
        page.locator('tbody tr', { hasText: catAutoDraftName })
      ).toHaveCount(0)

      // Verifikasi di Daftar Berita Admin (/admin/berita)
      await page.goto('/admin/berita')
      await expect(
        page.getByRole('heading', { name: 'Kelola Berita' })
      ).toBeVisible()

      const berita1Row = page.locator('tbody tr', { hasText: berita1Title })
      await expect(berita1Row).toBeVisible()
      await expect(berita1Row).toContainText('Tanpa Kategori')
      await expect(berita1Row).toContainText('Draf')

      const berita2Row = page.locator('tbody tr', { hasText: berita2Title })
      await expect(berita2Row).toBeVisible()
      await expect(berita2Row).toContainText('Diterbitkan')
      await expect(berita2Row).toContainText(catOtherName)

      // Pastikan Berita 1 tidak ikut terjaring filter kategori "Informasi"
      await page.goto('/admin/berita?category=Informasi')
      await expect(
        page.locator('tbody tr', { hasText: berita1Title })
      ).toHaveCount(0)

      // Buka halaman edit Berita 1 -> klik Terbitkan Berita harus ditolak (belum pilih kategori)
      await page.goto(`/admin/berita/tambah?ref=${berita1.uuid}`)
      await expect(page.locator('#title, input[placeholder*="Judul"]').first()).toBeVisible({
        timeout: 15_000,
      }).catch(async () => {
        await expect(
          page.getByRole('button', { name: 'Terbitkan Berita' })
        ).toBeVisible()
      })

      await page.getByRole('button', { name: 'Terbitkan Berita' }).click()
      await expect(
        page.getByText('Pilih minimal 1 kategori berita.')
      ).toBeVisible()

      // Pastikan di database status Berita 1 tetap DRAFT
      const statusCheck = await pool.query<{ status: string }>(
        'SELECT status FROM public.berita WHERE id = $1',
        [berita1.id]
      )
      expect(statusCheck.rows[0]?.status).toBe('DRAFT')

      // ------------------------------------------------------------------
      // KASUS B: Multi-select Pindahkan & Hapus Kategori
      // ------------------------------------------------------------------
      await page.goto('/admin/berita/kategori')
      await createCategoryViaUi(catMultiName)

      const catMultiRes = await pool.query<{ id: number }>(
        'SELECT id FROM public.categories WHERE name = $1 LIMIT 1',
        [catMultiName]
      )
      const catMultiId = Number(catMultiRes.rows[0]?.id)
      expect(catMultiId).toBeGreaterThan(0)

      const berita3Title = `E2E Multi Pindah ${shortId}`
      const berita3 = await createPublishedTestNews(pool, {
        title: berita3Title,
        slug: `e2e-multi-pindah-${shortId}`,
        categoryIds: [catMultiId],
      })
      createdNewsIds.push(berita3.id)

      await page.reload()
      const catMultiRow = page.locator('tbody tr', { hasText: catMultiName })
      await expect(catMultiRow).toBeVisible()
      await catMultiRow
        .getByRole('button', {
          name: `Kelola berita terkait kategori ${catMultiName}`,
        })
        .click()

      const multiDialog = page.getByRole('dialog')
      await expect(multiDialog).toBeVisible()
      await expect(multiDialog).toContainText(berita3Title)

      // Centang berita uji
      await multiDialog
        .getByRole('checkbox', { name: `Pilih berita ${berita3Title}` })
        .check()

      // Pilih kategori tujuan (catOtherName)
      await multiDialog
        .locator('#target-category-select')
        .selectOption(String(catOtherId))

      // Karena semua berita (1/1) dicentang, klik "Pindahkan & Hapus Kategori" langsung eksekusi
      await multiDialog
        .getByRole('button', { name: 'Pindahkan & Hapus Kategori' })
        .click()

      await expect(multiDialog).toBeHidden({ timeout: 15_000 })
      await expect(page.getByRole('status')).toContainText(
        new RegExp(`dipindahkan ke "${catOtherName}".*kategori "${catMultiName}" dihapus`, 'i')
      )
      await expect(
        page.locator('tbody tr', { hasText: catMultiName })
      ).toHaveCount(0)

      // Verifikasi Berita 3 sudah pindah ke catOtherName dan tetap Diterbitkan
      await page.goto('/admin/berita')
      const berita3Row = page.locator('tbody tr', { hasText: berita3Title })
      await expect(berita3Row).toBeVisible()
      await expect(berita3Row).toContainText(catOtherName)
      await expect(berita3Row).toContainText('Diterbitkan')
    } finally {
      await pool.end()
    }
  })
})

// ============================================================================
// 3. SKENARIO FOOTER TAUTAN TERKAIT (BATAS MAKSIMAL 5)
// ============================================================================
test.describe('3. Footer Tautan Terkait (Batas Maksimal 5)', () => {
  test('Menampilkan indikator (X / 5) dan menonaktifkan tombol Tambah Tautan saat mencapai 5', async ({
    page,
  }) => {
    const pool = createPgPool()
    let originalSettingRow: { data: unknown } | null = null

    try {
      // Cadangkan pengaturan headerFooter saat ini dari database agar pasti pulih
      const existing = await pool.query<{ data: unknown }>(
        `SELECT data FROM public.site_settings WHERE section_key = 'headerFooter' LIMIT 1`
      )
      originalSettingRow = existing.rows[0] ?? null

      await page.goto('/admin/pengaturan')
      await expect(
        page.getByRole('heading', { name: 'Pengaturan Beranda Pengunjung' })
      ).toBeVisible()

      await page.getByRole('tab', { name: /Header & Footer/i }).click()
      await expect(
        page.getByRole('heading', { name: 'Tautan Terkait di Footer' })
      ).toBeVisible()

      const addButton = page.getByRole('button', { name: 'Tambah Tautan' })
      const counterBadge = page.getByText(/^\(\d+\s*\/\s*5\)$/)
      await expect(counterBadge).toBeVisible()

      const initialCounterText = (await counterBadge.textContent()) ?? ''
      const initialMatch = initialCounterText.match(/\((\d+)\s*\/\s*5\)/)
      expect(initialMatch).not.toBeNull()
      const initialCount = Number(initialMatch![1])

      // Jika sudah 5, hapus 1 dulu agar kita bisa menguji penambahan hingga 5 secara penuh
      if (initialCount === 5) {
        await expect(addButton).toBeDisabled()
        await page
          .locator('button[aria-label^="Hapus tautan "]')
          .last()
          .click()
        await expect(counterBadge).toHaveText('(4 / 5)')
        await expect(addButton).toBeEnabled()
      }

      // Tambahkan tautan hingga mencapai 5
      let currentCount = initialCount === 5 ? 4 : initialCount
      while (currentCount < 5) {
        await expect(addButton).toBeEnabled()
        await addButton.click()
        currentCount += 1
        await expect(counterBadge).toHaveText(`(${currentCount} / 5)`)

        // Isi label & URL agar data valid jika disimpan
        await page
          .getByLabel(`Nama lembaga tautan terkait ${currentCount}`)
          .fill(`Lembaga Uji E2E ${currentCount}`)
        await page
          .getByLabel(`URL tujuan tautan terkait ${currentCount}`)
          .fill(`https://uji-e2e-${currentCount}.sukabumikota.go.id`)
      }

      await expect(counterBadge).toHaveText('(5 / 5)')
      await expect(addButton).toBeDisabled()
      await expect(
        page.getByText('Batas tercapai: maksimal 5 tautan terkait.')
      ).toBeVisible()

      // Simpan perubahan lalu verifikasi setelah reload tetap (5 / 5) dan tombol disabled
      await page.getByRole('button', { name: 'Simpan Perubahan' }).click()
      await expect(page.getByRole('status')).toBeVisible({ timeout: 10_000 })

      await page.reload()
      await page.getByRole('tab', { name: /Header & Footer/i }).click()
      await expect(page.getByText('(5 / 5)')).toBeVisible()
      await expect(
        page.getByRole('button', { name: 'Tambah Tautan' })
      ).toBeDisabled()
    } finally {
      // Kembalikan pengaturan footer ke kondisi semula di database
      if (originalSettingRow) {
        await pool.query(
          `UPDATE public.site_settings SET data = $1::jsonb, updated_at = NOW() WHERE section_key = 'headerFooter'`,
          [JSON.stringify(originalSettingRow.data)]
        )
      } else {
        await pool.query(
          `DELETE FROM public.site_settings WHERE section_key = 'headerFooter'`
        )
      }
      await pool.end()
    }
  })
})

// ============================================================================
// 4. SKENARIO SUPER ADMIN UTAMA VS SUPER ADMIN 2 & KONFIRMASI SANDI
// ============================================================================
test.describe('4. Super Admin Utama vs Super Admin 2 & Konfirmasi Sandi', () => {
  test.use({ storageState: { cookies: [], origins: [] } })

  const secondarySuperAdminEmail = 'e2e.superadmin2@sukabumikota.go.id'

  async function cleanupSecondarySuperAdmin(): Promise<void> {
    const pool = createPgPool()
    try {
      await pool.query(
        'DELETE FROM public.users WHERE LOWER(email) = LOWER($1)',
        [secondarySuperAdminEmail]
      )
    } finally {
      await pool.end()
    }
  }

  test.beforeAll(async () => {
    await cleanupSecondarySuperAdmin()
  })

  test.afterAll(async () => {
    await cleanupSecondarySuperAdmin()
  })

  test('Super Admin Utama wajib re-auth saat buat Super Admin 2, dan Super Admin 2 tidak bisa mengelola Super Admin Utama', async ({
    page,
  }) => {
    test.setTimeout(90_000)
    await cleanupSecondarySuperAdmin()

    try {
      const superAdminLoginPath = getRoleLoginPath('SUPER_ADMIN')

      // Login sebagai Super Admin Utama
      await page.goto(superAdminLoginPath)
      await page.locator('#login-email').fill('superadmin@sukabumikota.go.id')
      await page.locator('#login-password').fill('AdminSukabumi123!')
      await page.getByRole('button', { name: 'Masuk ke Portal' }).click()
      await expect(page).toHaveURL(/\/admin$/)

      await page.goto('/admin/users')
      await expect(
        page.getByRole('heading', { name: 'Manajemen User' })
      ).toBeVisible()

      const primaryRowAsPrimary = page.locator('tbody tr', {
        hasText: 'superadmin@sukabumikota.go.id',
      })
      await expect(primaryRowAsPrimary).toContainText('Utama')

      await page.getByRole('button', { name: 'Tambah User Baru' }).click()
      const createDialog = page.getByRole('dialog', {
        name: 'Tambah User Baru',
      })
      await expect(createDialog).toBeVisible()

      // Pastikan input konfirmasi sandi tidak tampil untuk role non-SUPER_ADMIN
      await expect(
        createDialog.locator('#create-admin-password')
      ).toHaveCount(0)

      await createDialog
        .locator('#create-user-name')
        .fill('Super Admin Cadangan E2E')
      await createDialog
        .locator('#create-user-email')
        .fill(secondarySuperAdminEmail)
      await createDialog.locator('#create-user-role').click()
      await createDialog
        .getByRole('option', { name: 'Super Admin' })
        .click()
      await createDialog
        .locator('#create-user-password')
        .fill('SandiCadangan123!')

      const adminPasswordInput = createDialog.locator('#create-admin-password')
      await expect(adminPasswordInput).toBeVisible()

      // Uji gagal saat sandi konfirmasi salah
      await adminPasswordInput.fill('SandiKonfirmasiSalah999!')
      await createDialog.getByRole('button', { name: 'Simpan Akun' }).click()

      await expect(createDialog.locator('[role="alert"]')).toContainText(
        /tidak sesuai/i
      )
      await expect(createDialog).toBeVisible()

      // Uji berhasil saat sandi konfirmasi benar
      await adminPasswordInput.fill('AdminSukabumi123!')
      await createDialog.getByRole('button', { name: 'Simpan Akun' }).click()

      const createdDialog = page.getByRole('dialog', {
        name: 'Akun Baru Berhasil Dibuat',
      })
      await expect(createdDialog).toBeVisible({ timeout: 15_000 })
      await expect(async () => {
        if (await createdDialog.isVisible()) {
          await createdDialog.getByRole('button', { name: 'Selesai' }).click()
        }
        await expect(createdDialog).toBeHidden({ timeout: 2000 })
      }).toPass({ timeout: 10_000 })

      const secondaryRow = page.locator('tbody tr', {
        hasText: secondarySuperAdminEmail,
      })
      await expect(secondaryRow).toBeVisible()
      await expect(secondaryRow).not.toContainText('Utama')

      // Keluar dari Super Admin Utama dan masuk sebagai Super Admin 2
      await page.locator('aside button[aria-haspopup="menu"]').click()
      await page.getByRole('menuitem', { name: 'Keluar' }).click()
      await page.getByRole('button', { name: 'Ya, Keluar' }).click()
      await expect(page).toHaveURL(
        new RegExp(`${escapeRegExp(superAdminLoginPath)}(\\?.*)?$`)
      )

      await page.locator('#login-email').fill(secondarySuperAdminEmail)
      await page.locator('#login-password').fill('SandiCadangan123!')
      await page.getByRole('button', { name: 'Masuk ke Portal' }).click()

      // Lewati halaman wajib ganti kata sandi
      await expect(page).toHaveURL(/\/ganti-sandi-wajib$/)
      await page.locator('#force-current-password').fill('SandiCadangan123!')
      await page.locator('#force-new-password').fill('SandiBaruAdmin2Valid456!')
      await page
        .locator('#force-confirm-password')
        .fill('SandiBaruAdmin2Valid456!')
      await page
        .getByRole('button', { name: 'Simpan Kata Sandi Baru' })
        .click()
      await expect(page).toHaveURL(/\/admin$/)

      // Buka /admin/users sebagai Super Admin 2
      await page.goto('/admin/users')
      await expect(
        page.getByRole('heading', { name: 'Manajemen User' })
      ).toBeVisible()

      // Verifikasi badge Utama tampil di baris Super Admin Utama
      const primaryRowAsSecondary = page.locator('tbody tr', {
        hasText: 'superadmin@sukabumikota.go.id',
      })
      await expect(primaryRowAsSecondary).toBeVisible()
      await expect(primaryRowAsSecondary).toContainText('Utama')

      // Verifikasi seluruh tombol aksi pada baris Super Admin Utama nonaktif dengan title pelindung
      const expectedTitle = 'Hanya dapat dikelola oleh Super Admin Utama'
      const editBtn = primaryRowAsSecondary.getByRole('button', {
        name: /^Edit akun /i,
      })
      const resetBtn = primaryRowAsSecondary.getByRole('button', {
        name: /^Reset sandi akun /i,
      })
      const toggleBtn = primaryRowAsSecondary.getByRole('button', {
        name: /^(Nonaktifkan|Aktifkan) akun /i,
      })
      const deleteBtn = primaryRowAsSecondary.getByRole('button', {
        name: /^Hapus akun /i,
      })

      await expect(editBtn).toBeDisabled()
      await expect(editBtn).toHaveAttribute('title', expectedTitle)
      await expect(resetBtn).toBeDisabled()
      await expect(resetBtn).toHaveAttribute('title', expectedTitle)
      await expect(toggleBtn).toBeDisabled()
      await expect(toggleBtn).toHaveAttribute('title', expectedTitle)
      await expect(deleteBtn).toBeDisabled()
      await expect(deleteBtn).toHaveAttribute('title', expectedTitle)

      // Verifikasi opsi SUPER_ADMIN tidak tersedia di modal Tambah User untuk Super Admin 2
      await page.getByRole('button', { name: 'Tambah User Baru' }).click()
      const addDialogSecondary = page.getByRole('dialog', {
        name: 'Tambah User Baru',
      })
      await expect(addDialogSecondary).toBeVisible()
      await addDialogSecondary.locator('#create-user-role').click()
      await expect(
        addDialogSecondary.getByRole('option', { name: 'Super Admin' })
      ).toHaveCount(0)
      await addDialogSecondary.locator('#create-user-role').click()
      await addDialogSecondary.getByRole('button', { name: 'Batal' }).click()
      await expect(addDialogSecondary).toBeHidden()
    } finally {
      await cleanupSecondarySuperAdmin()
    }
  })
})
