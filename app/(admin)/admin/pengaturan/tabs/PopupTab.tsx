'use client'

import { useState } from 'react'
import {
  Upload,
  Trash2,
  ExternalLink,
  Image as ImageIcon,
  X,
  AlertCircle,
} from 'lucide-react'
import type { PopupSettings } from '@/lib/site-settings/types'
import {
  updateSiteSectionAction,
  resetSiteSectionAction,
  uploadSiteImageAction,
} from '@/lib/site-settings/actions'
import {
  INPUT_CLASS,
  LABEL_CLASS,
  SaveResetBar,
  useTabUnsavedGuard,
  type NotifyFn,
  type TabUnsavedProps,
} from './shared'

function isValidOptionalPopupHref(raw: string): boolean {
  const trimmed = raw.trim()
  if (!trimmed) return true
  if (trimmed.startsWith('/')) {
    return /^\/(?![/\\])/.test(trimmed)
  }
  try {
    const parsed = new URL(trimmed)
    return (
      (parsed.protocol === 'https:' || parsed.protocol === 'http:') &&
      Boolean(parsed.hostname)
    )
  } catch {
    return false
  }
}

export default function PopupTab({
  initialData,
  onSaved,
  onNotify,
  onDirtyChange,
  registerSaveHandler,
}: {
  initialData: PopupSettings
  onSaved: (data: PopupSettings) => void
  onNotify: NotifyFn
} & TabUnsavedProps) {
  const [formData, setFormData] = useState<PopupSettings>(initialData)
  const [isUploading, setIsUploading] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [isResetting, setIsResetting] = useState(false)
  const [hrefError, setHrefError] = useState<string | null>(null)

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    setIsUploading(true)
    try {
      const fd = new FormData()
      fd.append('file', file)
      const res = await uploadSiteImageAction(fd)
      if (!res.success || !res.imageUrl) {
        onNotify('error', res.error || 'Gagal mengunggah gambar pop-up.')
      } else {
        setFormData((prev) => ({
          ...prev,
          imageUrl: res.imageUrl!,
        }))
        onNotify(
          'success',
          'Gambar pop-up berhasil diunggah. Klik Simpan Perubahan untuk menerapkan ke beranda.'
        )
      }
    } catch {
      onNotify('error', 'Terjadi kesalahan saat mengunggah gambar pop-up.')
    } finally {
      setIsUploading(false)
      e.target.value = ''
    }
  }

  const saveChanges = async (): Promise<boolean> => {
    if (!isValidOptionalPopupHref(formData.href)) {
      const msg =
        'Format tautan tidak valid. Gunakan URL diawali https://, http://, atau path internal seperti /berita.'
      setHrefError(msg)
      onNotify('error', msg)
      return false
    }

    setHrefError(null)
    setIsSaving(true)

    const res = await updateSiteSectionAction('popup', formData)
    setIsSaving(false)

    if (res.success && res.data) {
      setFormData(res.data)
      onSaved(res.data)
      onNotify('success', 'Pengaturan Pop-up Beranda berhasil diperbarui.')
      return true
    } else {
      onNotify(
        'error',
        res.error || 'Gagal menyimpan pengaturan Pop-up Beranda.'
      )
      return false
    }
  }

  useTabUnsavedGuard(
    formData,
    initialData,
    saveChanges,
    onDirtyChange,
    registerSaveHandler
  )

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    await saveChanges()
  }

  const handleConfirmReset = async () => {
    setIsResetting(true)
    const res = await resetSiteSectionAction('popup')
    setIsResetting(false)

    if (res.success && res.data) {
      setFormData(res.data)
      setHrefError(null)
      onSaved(res.data)
      onNotify(
        'success',
        'Pengaturan Pop-up Beranda berhasil dikembalikan ke default.'
      )
    } else {
      onNotify('error', res.error || 'Gagal mereset pengaturan Pop-up Beranda.')
    }
  }

  const trimmedHref = formData.href.trim()
  const isExternalPreview =
    trimmedHref.startsWith('http://') || trimmedHref.startsWith('https://')

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Kolom Kiri: Pratinjau & Unggah Gambar Pop-up */}
        <div className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-[#172135]">
                Gambar Pop-up Beranda
              </h2>
              <p className="mt-1 text-xs sm:text-sm text-[#566276] leading-relaxed">
                Gambar ini muncul di tengah layar saat pengunjung pertama kali membuka beranda. Mendukung poster landscape maupun portrait (JPG, PNG, WebP, maks. 5 MB).
              </p>
            </div>

            {/* Pratinjau Modal Mini */}
            <div className="relative rounded-2xl border border-slate-200 bg-slate-900/85 p-5 sm:p-7 min-h-[240px] sm:min-h-[300px] flex items-center justify-center overflow-hidden">
              {formData.imageUrl ? (
                <div className="relative w-fit max-w-full rounded-xl bg-white p-2 shadow-xl">
                  <span
                    aria-hidden="true"
                    className="absolute -top-2.5 -right-2.5 grid h-7 w-7 place-items-center rounded-full bg-[#172135] text-white ring-2 ring-white shadow"
                  >
                    <X size={14} strokeWidth={2.5} />
                  </span>
                  <img
                    src={formData.imageUrl}
                    alt="Pratinjau gambar pop-up"
                    width={640}
                    height={420}
                    className="block max-h-[260px] max-w-full w-auto h-auto rounded-lg object-contain bg-slate-50"
                  />
                  {trimmedHref && (
                    <div className="mt-2 flex min-w-0 max-w-full items-center gap-1.5 px-1 text-[11px] font-medium text-[#566276]">
                      <ExternalLink
                        size={12}
                        className="shrink-0 text-[#159447]"
                        aria-hidden="true"
                      />
                      <span className="truncate">{trimmedHref}</span>
                    </div>
                  )}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center text-center px-4 py-6 max-w-xs">
                  <div className="mb-3 grid h-12 w-12 place-items-center rounded-xl bg-white/10 text-white/80">
                    <ImageIcon size={24} aria-hidden="true" />
                  </div>
                  <p className="text-sm font-semibold text-white">
                    Belum ada gambar pop-up
                  </p>
                  <p className="mt-1 text-xs text-slate-300 leading-relaxed">
                    Unggah gambar pengumuman atau banner informasi untuk melihat pratinjau tampilan pop-up di sini.
                  </p>
                </div>
              )}

              {isUploading && (
                <div
                  role="status"
                  className="absolute inset-0 bg-slate-950/60 flex items-center justify-center"
                >
                  <span className="rounded-xl bg-white px-4 py-2 text-xs font-semibold text-[#172135] shadow">
                    Mengunggah gambar...
                  </span>
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <input
              id="upload-popup-image"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleFileUpload}
              className="sr-only"
            />
            <label
              htmlFor="upload-popup-image"
              className={`w-full sm:w-auto sm:flex-1 min-w-0 inline-flex items-center justify-center gap-2 rounded-xl bg-[#159447] px-4 py-2.5 text-xs sm:text-sm font-semibold text-white hover:bg-[#0f7a36] transition-colors cursor-pointer min-h-[44px] focus-within:ring-2 focus-within:ring-[#159447] ${
                isUploading ? 'opacity-60 pointer-events-none' : ''
              }`}
            >
              <Upload size={16} aria-hidden="true" />
              {isUploading
                ? 'Mengunggah...'
                : formData.imageUrl
                  ? 'Ganti Gambar Pop-up'
                  : 'Unggah Gambar Pop-up'}
            </label>

            {formData.imageUrl && (
              <button
                type="button"
                onClick={() =>
                  setFormData((prev) => ({ ...prev, imageUrl: '' }))
                }
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-red-200 bg-white px-4 py-2.5 text-xs sm:text-sm font-semibold text-red-600 hover:bg-red-50 transition-colors cursor-pointer min-h-[44px]"
              >
                <Trash2 size={15} aria-hidden="true" />
                Hapus Gambar
              </button>
            )}
          </div>
        </div>

        {/* Kolom Kanan: Status Aktif, Tautan & Aksesibilitas */}
        <div className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm space-y-5">
          {/* Status Toggle */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-bold text-[#172135]">
                    Status Pop-up
                  </span>
                  <span
                    className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${
                      formData.enabled
                        ? 'bg-green-100 text-[#0f7a36]'
                        : 'bg-slate-200 text-[#566276]'
                    }`}
                  >
                    {formData.enabled ? 'Aktif' : 'Nonaktif'}
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-[#566276]">
                  Tampilkan pop-up sekali per sesi di beranda.
                </p>
              </div>

              <button
                id="popup-enabled-toggle"
                type="button"
                role="switch"
                aria-checked={formData.enabled}
                aria-label="Aktifkan Pop-up Beranda"
                onClick={() =>
                  setFormData((prev) => ({ ...prev, enabled: !prev.enabled }))
                }
                className={`relative inline-flex h-11 w-[62px] shrink-0 items-center rounded-full p-1 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#159447] focus-visible:ring-offset-2 ${
                  formData.enabled ? 'bg-[#159447]' : 'bg-slate-300'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`inline-block h-7 w-7 rounded-full bg-white shadow transition-transform ${
                    formData.enabled ? 'translate-x-[26px]' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            {formData.enabled && !formData.imageUrl && (
              <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-900">
                <AlertCircle
                  size={15}
                  className="mt-0.5 shrink-0 text-amber-600"
                  aria-hidden="true"
                />
                <span>
                  Pop-up sedang aktif, tetapi belum ada gambar. Unggah gambar di kolom kiri agar pop-up tampil ke pengunjung.
                </span>
              </div>
            )}
          </div>

          {/* Tautan Tujuan */}
          <div>
            <label htmlFor="popup-href" className={LABEL_CLASS}>
              Tautan Hyperlink Gambar (Opsional)
            </label>
            <input
              id="popup-href"
              type="text"
              value={formData.href}
              onChange={(e) => {
                setFormData((prev) => ({ ...prev, href: e.target.value }))
                if (hrefError) setHrefError(null)
              }}
              placeholder="https://sukabumikota.go.id/... atau /berita"
              aria-invalid={hrefError ? 'true' : 'false'}
              aria-describedby="popup-href-help"
              className={`${INPUT_CLASS} ${
                hrefError
                  ? 'border-red-400 focus:border-red-500 focus:ring-red-200'
                  : ''
              }`}
            />
            {hrefError ? (
              <p
                id="popup-href-help"
                role="alert"
                className="mt-1.5 text-xs font-medium text-red-600"
              >
                {hrefError}
              </p>
            ) : (
              <p
                id="popup-href-help"
                className="mt-1.5 text-xs text-[#566276] leading-relaxed"
              >
                {trimmedHref
                  ? isExternalPreview
                    ? 'Tautan eksternal terdeteksi: gambar akan membuka halaman tujuan di tab baru saat diklik.'
                    : 'Tautan internal terdeteksi: gambar akan berpindah ke halaman tujuan di tab yang sama saat diklik.'
                  : 'Kosongkan jika gambar hanya bersifat informasi tanpa tautan klik.'}
              </p>
            )}
          </div>
        </div>
      </div>

      <SaveResetBar
        isSaving={isSaving}
        isResetting={isResetting}
        resetQuestion="Kosongkan gambar dan nonaktifkan pop-up beranda?"
        onConfirmReset={handleConfirmReset}
      />
    </form>
  )
}
