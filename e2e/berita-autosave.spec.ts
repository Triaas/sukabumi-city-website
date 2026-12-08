import crypto from 'crypto'
import fs from 'fs'
import path from 'path'
import pg from 'pg'
import { test, expect } from '@playwright/test'

const { Pool } = pg
const TEST_PREFIX = '[E2E Autosave]'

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
  loadEnvLocal()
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

async function cleanupAutosaveTestBerita(): Promise<void> {
  const pool = createPgPool()
  try {
    await pool.query(`DELETE FROM public.berita WHERE title LIKE $1`, [
      `${TEST_PREFIX}%`,
    ])
  } finally {
    await pool.end()
  }
}

test.describe('Auto-Save Tulis Berita', () => {
  test.afterAll(async () => {
    await cleanupAutosaveTestBerita()
  })

  test('auto-save naskah baru ke DB dan tidak memunculkan pop-up keluar setelah tersimpan', async ({
    page,
  }) => {
    const uniqueTitle = `${TEST_PREFIX} Draf Otomatis ${Date.now()}`
    const uniqueBody = 'Paragraf uji auto-save otomatis ke database.'

    await page.goto('/admin/berita/tambah')
    await page.evaluate(() => {
      for (const key of Object.keys(window.localStorage)) {
        if (key.startsWith('sukabumi_berita_autosave:')) {
          window.localStorage.removeItem(key)
        }
      }
    })
    await page.reload()

    const titleInput = page.locator('input[maxlength="120"]')
    await expect(titleInput).toBeVisible()
    await titleInput.fill(uniqueTitle)

    const editor = page.locator('.ProseMirror')
    await editor.click()
    await editor.fill(uniqueBody)

    // Tunggu debounce DB 3 detik + roundtrip server action
    await expect(page.getByText(/Tersimpan otomatis/)).toBeVisible({
      timeout: 12_000,
    })

    // URL harus diperbarui ke ?ref=<uuid>
    await expect(page).toHaveURL(/\/admin\/berita\/tambah\?ref=[0-9a-f-]+/i)
    const refUuid = new URL(page.url()).searchParams.get('ref')
    expect(refUuid).toBeTruthy()

    // Verifikasi langsung ke DB bahwa naskah tersimpan sebagai DRAFT
    const pool = createPgPool()
    try {
      const { rows } = await pool.query(
        `SELECT title, content, status FROM public.berita WHERE uuid = $1 LIMIT 1`,
        [refUuid]
      )
      expect(rows).toHaveLength(1)
      expect(rows[0].title).toBe(uniqueTitle)
      expect(rows[0].content).toContain(uniqueBody)
      expect(rows[0].status).toBe('DRAFT')
    } finally {
      await pool.end()
    }

    // Klik Kelola Berita -> tidak boleh memunculkan pop-up konfirmasi
    await page.getByRole('link', { name: 'Kelola Berita' }).click()
    await expect(
      page.getByText('Apakah ingin menyimpan perubahan?')
    ).not.toBeVisible()
    await expect(page).toHaveURL(/\/admin\/berita$/)
  })

  test('simulasi offline menyimpan ke localStorage, pulihkan setelah reload, lalu sinkron ke DB saat online', async ({
    page,
    context,
  }) => {
    const offlineTitle = `${TEST_PREFIX} Offline Recovery ${Date.now()}`
    const offlineBody = 'Tulisan berita yang diketik saat koneksi WiFi terputus.'

    await page.goto('/admin/berita/tambah')
    await page.evaluate(() => {
      for (const key of Object.keys(window.localStorage)) {
        if (key.startsWith('sukabumi_berita_autosave:')) {
          window.localStorage.removeItem(key)
        }
      }
    })
    await page.reload()

    // Simulasikan WiFi mati / offline
    await context.setOffline(true)

    const titleInput = page.locator('input[maxlength="120"]')
    await titleInput.fill(offlineTitle)

    const editor = page.locator('.ProseMirror')
    await editor.click()
    await editor.fill(offlineBody)

    // Indikator offline harus tampil setelah debounce localStorage (500ms)
    await expect(
      page.getByText(/Offline, tersimpan di perangkat/)
    ).toBeVisible({ timeout: 6_000 })

    // Kembali online lalu reload halaman (simulasi browser dibuka kembali setelah mati lampu)
    await context.setOffline(false)
    await page.reload()

    // Banner pemulihan draf lokal harus muncul
    await expect(
      page.getByText('Draf cadangan lokal ditemukan')
    ).toBeVisible({ timeout: 8_000 })

    await page.getByRole('button', { name: 'Pulihkan Draf' }).click()

    // Judul dan isi editor kembali terisi
    await expect(titleInput).toHaveValue(offlineTitle)
    await expect(page.locator('.ProseMirror')).toContainText(offlineBody)

    // Karena sudah online, draf hasil pulihan otomatis tersinkron ke DB
    await expect(page.getByText(/Tersimpan otomatis/)).toBeVisible({
      timeout: 12_000,
    })
    await expect(page).toHaveURL(/\/admin\/berita\/tambah\?ref=[0-9a-f-]+/i)
  })

  test('berita berstatus PUBLISHED hanya dicadangkan lokal dan tidak menimpa DB otomatis', async ({
    page,
  }) => {
    const originalTitle = `${TEST_PREFIX} Published Original ${Date.now()}`
    const editedTitle = `${TEST_PREFIX} Published Edited ${Date.now()}`
    const slug = `e2e-autosave-published-${Date.now()}`
    const uuid = crypto.randomUUID()

    const pool = createPgPool()
    try {
      await pool.query(
        `INSERT INTO public.berita (
           uuid, title, slug, content, author_id, author_name, author_role,
           status, was_published, published_at, created_at, updated_at
         )
         VALUES ($1, $2, $3, '<p>Konten tayang awal</p>', 1, 'Super Admin', 'SUPER_ADMIN', 'PUBLISHED', TRUE, NOW(), NOW(), NOW())`,
        [uuid, originalTitle, slug]
      )
    } finally {
      await pool.end()
    }

    await page.goto(`/admin/berita/tambah?ref=${uuid}`)
    const titleInput = page.locator('input[maxlength="120"]')
    await expect(titleInput).toHaveValue(originalTitle)

    await titleInput.fill(editedTitle)

    // Harus menampilkan cadangan lokal aktif (bukan tersimpan otomatis ke DB)
    await expect(page.getByText(/Cadangan lokal aktif/)).toBeVisible({
      timeout: 6_000,
    })

    // Tunggu melewati batas debounce DB (3,5 detik) lalu pastikan DB tidak tertimpa
    await page.waitForTimeout(3_800)
    await expect(page.getByText(/Tersimpan otomatis/)).not.toBeVisible()

    const verifyPool = createPgPool()
    try {
      const { rows } = await verifyPool.query(
        `SELECT title, status FROM public.berita WHERE uuid = $1 LIMIT 1`,
        [uuid]
      )
      expect(rows[0].title).toBe(originalTitle)
      expect(rows[0].status).toBe('PUBLISHED')
    } finally {
      await verifyPool.end()
    }

    // Klik Kelola Berita -> pop-up konfirmasi harus tetap muncul untuk PUBLISHED
    await page.getByRole('link', { name: 'Kelola Berita' }).click()
    await expect(
      page.getByText('Apakah ingin menyimpan perubahan?')
    ).toBeVisible()

    // Klik Jangan Simpan -> pindah ke daftar berita & bersihkan localStorage
    await page.getByRole('button', { name: 'Jangan Simpan' }).click()
    await expect(page).toHaveURL(/\/admin\/berita$/)
  })
})
