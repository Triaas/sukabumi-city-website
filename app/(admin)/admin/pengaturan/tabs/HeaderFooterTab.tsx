'use client'

import { useState } from 'react'
import {
  Upload,
  Plus,
  Trash2,
  RotateCcw,
  Save,
  X,
  ImageIcon,
} from 'lucide-react'
import type { HeaderFooterSettings } from '@/lib/site-settings/types'
import { MAX_RELATED_LINKS } from '@/lib/site-settings/defaults'
import {
  updateSiteSectionAction,
  resetSiteSectionAction,
  uploadSiteImageAction,
} from '@/lib/site-settings/actions'
import { useTabUnsavedGuard, type TabUnsavedProps } from './shared'

export default function HeaderFooterTab({
  initialData,
  onSaved,
  onNotify,
  onDirtyChange,
  registerSaveHandler,
}: {
  initialData: HeaderFooterSettings
  onSaved: (data: HeaderFooterSettings) => void
  onNotify: (type: 'success' | 'error', message: string) => void
} & TabUnsavedProps) {
  const [formData, setFormData] = useState<HeaderFooterSettings>(initialData)
  const [uploadingLogo, setUploadingLogo] = useState(false)
  const [uploadingRelatedIndex, setUploadingRelatedIndex] = useState<
    number | null
  >(null)
  const [isSaving, setIsSaving] = useState(false)
  const [isResetting, setIsResetting] = useState(false)
  const [showResetConfirm, setShowResetConfirm] = useState(false)

  const isRelatedLinksFull = formData.relatedLinks.length >= MAX_RELATED_LINKS

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    setUploadingLogo(true)

    try {
      const fd = new FormData()
      fd.append('file', file)
      const res = await uploadSiteImageAction(fd)
      if (!res.success || !res.imageUrl) {
        onNotify('error', res.error || 'Gagal mengunggah logo.')
      } else {
        setFormData((prev) => ({
          ...prev,
          headerLogoUrl: res.imageUrl!,
          footerLogoUrl: res.imageUrl!,
        }))
        onNotify(
          'success',
          'Logo berhasil diunggah. Klik Simpan Perubahan untuk memperbarui Navbar & Footer.'
        )
      }
    } catch {
      onNotify('error', 'Terjadi kesalahan saat mengunggah logo.')
    } finally {
      setUploadingLogo(false)
      e.target.value = ''
    }
  }

  const handleAddRelatedLink = () => {
    setFormData((prev) => {
      if (prev.relatedLinks.length >= MAX_RELATED_LINKS) return prev
      return {
        ...prev,
        relatedLinks: [
          ...prev.relatedLinks,
          { label: 'Tautan Baru', href: 'https://' },
        ],
      }
    })
  }

  const handleUpdateRelatedLink = (
    index: number,
    field: 'label' | 'href' | 'logoUrl',
    value: string
  ) => {
    setFormData((prev) => {
      const next = [...prev.relatedLinks]
      next[index] = { ...next[index], [field]: value }
      return { ...prev, relatedLinks: next }
    })
  }

  const handleRelatedLogoUpload = async (
    index: number,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0]
    if (!file) return

    setUploadingRelatedIndex(index)

    try {
      const fd = new FormData()
      fd.append('file', file)
      const res = await uploadSiteImageAction(fd)
      if (!res.success || !res.imageUrl) {
        onNotify('error', res.error || 'Gagal mengunggah logo lembaga.')
      } else {
        handleUpdateRelatedLink(index, 'logoUrl', res.imageUrl)
        onNotify(
          'success',
          'Logo lembaga berhasil diunggah. Klik Simpan Perubahan untuk menerapkan.'
        )
      }
    } catch {
      onNotify('error', 'Terjadi kesalahan saat mengunggah logo lembaga.')
    } finally {
      setUploadingRelatedIndex(null)
      e.target.value = ''
    }
  }

  const handleRemoveRelatedLogo = (index: number) => {
    setFormData((prev) => {
      const next = [...prev.relatedLinks]
      const { logoUrl: _removed, ...rest } = next[index]
      next[index] = rest
      return { ...prev, relatedLinks: next }
    })
  }

  const handleRemoveRelatedLink = (index: number) => {
    setFormData((prev) => ({
      ...prev,
      relatedLinks: prev.relatedLinks.filter((_, idx) => idx !== index),
    }))
  }

  const saveChanges = async (): Promise<boolean> => {
    setIsSaving(true)

    const res = await updateSiteSectionAction('headerFooter', formData)
    setIsSaving(false)

    if (res.success && res.data) {
      setFormData(res.data)
      onSaved(res.data)
      onNotify(
        'success',
        'Pengaturan Header & Footer berhasil disimpan dan langsung diperbarui di seluruh halaman publik.'
      )
      return true
    } else {
      onNotify(
        'error',
        res.error || 'Gagal menyimpan pengaturan Header & Footer.'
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

    const res = await resetSiteSectionAction('headerFooter')
    setIsResetting(false)
    setShowResetConfirm(false)

    if (res.success && res.data) {
      setFormData(res.data)
      onSaved(res.data)
      onNotify(
        'success',
        'Header & Footer berhasil dikembalikan ke pengaturan awal.'
      )
    } else {
      onNotify('error', res.error || 'Gagal mereset Header & Footer.')
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Kolom Kiri: Identitas Brand (Navbar di atas, Footer di bawah) */}
        <div className="lg:col-span-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-6">
          <div>
            <h2 className="text-lg font-bold text-[#172135]">
              Identitas Brand (Navbar &amp; Footer)
            </h2>
            <p className="text-xs text-[#566276] mt-0.5">
              Dipisah menjadi bagian Navbar di atas dan bagian Footer di bawah agar lebih fokus.
            </p>
          </div>

          {/* Bagian Atas: Navbar */}
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200">
              <h3 className="text-sm font-bold text-[#172135]">
                Pengaturan Navbar
              </h3>
              <span className="text-[11px] font-medium text-[#566276]">
                Teks identitas juga tampil di footer
              </span>
            </div>

            {/* Logo Instansi (Navbar & Footer) */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="h-16 w-24 shrink-0 rounded-lg bg-slate-900/85 flex items-center justify-center p-2">
                  <img
                    src={
                      formData.headerLogoUrl ||
                      formData.footerLogoUrl ||
                      '/logo.png'
                    }
                    alt="Logo Instansi"
                    width={64}
                    height={64}
                    className="max-h-full w-auto object-contain"
                  />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#172135]">
                    Logo Instansi
                  </p>
                  <p className="text-[11px] text-[#566276] mt-0.5">
                    Digunakan bersama di Navbar dan Footer.
                  </p>
                </div>
              </div>
              <div className="shrink-0">
                <input
                  id="upload-brand-logo"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleLogoUpload}
                  className="sr-only"
                />
                <label
                  htmlFor="upload-brand-logo"
                  className={`w-full sm:w-auto inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#159447] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0f7a36] cursor-pointer min-h-[44px] ${uploadingLogo ? 'opacity-60 pointer-events-none' : ''
                    }`}
                >
                  <Upload size={14} aria-hidden="true" />
                  {uploadingLogo ? 'Mengunggah...' : 'Ganti Logo'}
                </label>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="hf-top-label"
                  className="block text-xs font-bold uppercase tracking-wider text-[#172135] mb-1.5"
                >
                  Label Atas
                </label>
                <input
                  id="hf-top-label"
                  type="text"
                  value={formData.topLabel}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, topLabel: e.target.value }))
                  }
                  placeholder="WEBSITE RESMI"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#172135] focus:border-[#159447] focus:outline-none focus:ring-2 focus:ring-[#159447]/20"
                />
              </div>

              <div>
                <label
                  htmlFor="hf-motto"
                  className="block text-xs font-bold uppercase tracking-wider text-[#172135] mb-1.5"
                >
                  Teks Motto
                </label>
                <input
                  id="hf-motto"
                  type="text"
                  value={formData.mottoText}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      mottoText: e.target.value,
                    }))
                  }
                  placeholder="Reugreug Pageuh Repeh Rapih"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#172135] focus:border-[#159447] focus:outline-none focus:ring-2 focus:ring-[#159447]/20"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="hf-org-name"
                className="block text-xs font-bold uppercase tracking-wider text-[#172135] mb-1.5"
              >
                Nama Instansi
              </label>
              <input
                id="hf-org-name"
                type="text"
                value={formData.orgName}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, orgName: e.target.value }))
                }
                placeholder="Pemerintah Kota Sukabumi"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-semibold text-[#172135] focus:border-[#159447] focus:outline-none focus:ring-2 focus:ring-[#159447]/20"
              />
            </div>
          </div>

          {/* Pemisah Tegas Navbar & Footer */}
          <div className="border-t-2 border-slate-200 pt-5 space-y-4">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200">
              <h3 className="text-sm font-bold text-[#172135]">
                Pengaturan Footer
              </h3>
              <span className="text-[11px] font-medium text-[#566276]">
                Khusus bagian bawah halaman
              </span>
            </div>

            <div>
              <label
                htmlFor="hf-footer-desc"
                className="block text-xs font-bold uppercase tracking-wider text-[#172135] mb-1.5"
              >
                Deskripsi Singkat Footer
              </label>
              <textarea
                id="hf-footer-desc"
                rows={3}
                value={formData.footerDescription}
                onChange={(e) =>
                  setFormData((prev) => ({
                    ...prev,
                    footerDescription: e.target.value,
                  }))
                }
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#172135] focus:border-[#159447] focus:outline-none focus:ring-2 focus:ring-[#159447]/20"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="hf-managed-label"
                  className="block text-xs font-bold uppercase tracking-wider text-[#172135] mb-1.5"
                >
                  Dikelola Oleh (Nama)
                </label>
                <input
                  id="hf-managed-label"
                  type="text"
                  value={formData.managedByLabel}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      managedByLabel: e.target.value,
                    }))
                  }
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#172135] focus:border-[#159447] focus:outline-none focus:ring-2 focus:ring-[#159447]/20"
                />
              </div>
              <div>
                <label
                  htmlFor="hf-managed-url"
                  className="block text-xs font-bold uppercase tracking-wider text-[#172135] mb-1.5"
                >
                  Dikelola Oleh (URL)
                </label>
                <input
                  id="hf-managed-url"
                  type="url"
                  value={formData.managedByUrl}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      managedByUrl: e.target.value,
                    }))
                  }
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#172135] focus:border-[#159447] focus:outline-none focus:ring-2 focus:ring-[#159447]/20"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Kolom Kanan: Kontak Resmi, Tautan Terkait, Media Sosial */}
        <div className="lg:col-span-6 space-y-6">
          {/* Kontak Resmi */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
            <h2 className="text-lg font-bold text-[#172135]">
              Kontak Resmi & Alamat
            </h2>

            <div>
              <label
                htmlFor="hf-address"
                className="block text-xs font-bold uppercase tracking-wider text-[#172135] mb-1.5"
              >
                Teks Alamat Lengkap
              </label>
              <textarea
                id="hf-address"
                rows={3}
                value={formData.addressText}
                onChange={(e) =>
                  setFormData((prev) => ({
                    ...prev,
                    addressText: e.target.value,
                  }))
                }
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm leading-relaxed text-[#172135] focus:border-[#159447] focus:outline-none focus:ring-2 focus:ring-[#159447]/20"
              />
            </div>

            <div>
              <label
                htmlFor="hf-maps"
                className="block text-xs font-bold uppercase tracking-wider text-[#172135] mb-1.5"
              >
                Tautan Google Maps
              </label>
              <input
                id="hf-maps"
                type="url"
                value={formData.mapsUrl}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, mapsUrl: e.target.value }))
                }
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#172135] focus:border-[#159447] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="hf-phone-display"
                  className="block text-xs font-bold uppercase tracking-wider text-[#172135] mb-1.5"
                >
                  Teks Telepon
                </label>
                <input
                  id="hf-phone-display"
                  type="text"
                  value={formData.phoneDisplay}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      phoneDisplay: e.target.value,
                    }))
                  }
                  placeholder="Telp : +62 (266) 20229715"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#172135] focus:border-[#159447] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="hf-email"
                  className="block text-xs font-bold uppercase tracking-wider text-[#172135] mb-1.5"
                >
                  Alamat Email Resmi
                </label>
                <input
                  id="hf-email"
                  type="email"
                  value={formData.email}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, email: e.target.value }))
                  }
                  placeholder="diskominfo@sukabumikota.go.id"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#172135] focus:border-[#159447] focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Tautan Terkait & Media Sosial */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-lg font-bold text-[#172135]">
                    Tautan Terkait di Footer
                  </h2>
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-[#566276]">
                    ({formData.relatedLinks.length} / {MAX_RELATED_LINKS})
                  </span>
                </div>
                <p className="text-[11px] text-[#566276] mt-0.5">
                  {isRelatedLinksFull
                    ? `Batas tercapai: maksimal ${MAX_RELATED_LINKS} tautan terkait.`
                    : `Maksimal ${MAX_RELATED_LINKS} tautan terkait beserta logo lembaga (opsional).`}
                </p>
              </div>
              <button
                type="button"
                onClick={handleAddRelatedLink}
                disabled={isRelatedLinksFull}
                className="inline-flex items-center gap-1.5 rounded-xl bg-green-50 border border-green-200 px-3 py-2 text-xs font-bold text-[#159447] hover:bg-green-100 disabled:opacity-50 disabled:hover:bg-green-50 disabled:cursor-not-allowed cursor-pointer min-h-[44px]"
              >
                <Plus size={14} aria-hidden="true" />
                Tambah Tautan
              </button>
            </div>

            {formData.relatedLinks.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-4 py-6 text-center">
                <p className="text-xs font-medium text-[#566276]">
                  Belum ada tautan terkait. Klik tombol Tambah Tautan untuk menambahkan lembaga.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {formData.relatedLinks.map((item, idx) => {
                  const isUploadingThis = uploadingRelatedIndex === idx
                  const uploadInputId = `related-link-logo-${idx}`
                  return (
                    <div
                      key={idx}
                      className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2.5">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-16 h-10 shrink-0 bg-white border border-slate-200 rounded-md px-1.5 py-1 flex items-center justify-center">
                            {item.logoUrl ? (
                              <img
                                src={item.logoUrl}
                                alt={item.label || `Logo tautan ${idx + 1}`}
                                width={64}
                                height={40}
                                className="h-full w-full object-contain"
                              />
                            ) : (
                              <ImageIcon
                                size={16}
                                className="text-slate-400"
                                aria-hidden="true"
                              />
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <input
                              id={uploadInputId}
                              type="file"
                              accept="image/jpeg,image/png,image/webp"
                              onChange={(e) => handleRelatedLogoUpload(idx, e)}
                              className="sr-only"
                            />
                            <label
                              htmlFor={uploadInputId}
                              className={`inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#172135] hover:bg-slate-100 cursor-pointer min-h-[34px] ${
                                isUploadingThis
                                  ? 'opacity-60 pointer-events-none'
                                  : ''
                              }`}
                            >
                              <Upload size={12} aria-hidden="true" />
                              {isUploadingThis
                                ? 'Mengunggah...'
                                : item.logoUrl
                                  ? 'Ganti Logo'
                                  : 'Unggah Logo'}
                            </label>
                            {item.logoUrl && (
                              <button
                                type="button"
                                onClick={() => handleRemoveRelatedLogo(idx)}
                                aria-label={`Hapus logo ${item.label || `tautan ${idx + 1}`}`}
                                className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-white px-2 py-1.5 text-[11px] font-semibold text-red-600 hover:bg-red-50 cursor-pointer min-h-[34px]"
                              >
                                <X size={12} aria-hidden="true" />
                                Hapus Logo
                              </button>
                            )}
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleRemoveRelatedLink(idx)}
                          aria-label={`Hapus tautan ${item.label || idx + 1}`}
                          className="grid size-9 shrink-0 place-items-center rounded-lg border border-red-200 bg-white text-red-600 hover:bg-red-50 cursor-pointer"
                        >
                          <Trash2 size={14} aria-hidden="true" />
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input
                          type="text"
                          aria-label={`Nama lembaga tautan terkait ${idx + 1}`}
                          value={item.label}
                          onChange={(e) =>
                            handleUpdateRelatedLink(
                              idx,
                              'label',
                              e.target.value
                            )
                          }
                          placeholder="Nama Lembaga"
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-[#172135] focus:border-[#159447] focus:outline-none focus:ring-2 focus:ring-[#159447]/20"
                        />
                        <input
                          type="url"
                          aria-label={`URL tujuan tautan terkait ${idx + 1}`}
                          value={item.href}
                          onChange={(e) =>
                            handleUpdateRelatedLink(idx, 'href', e.target.value)
                          }
                          placeholder="https://..."
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-[#172135] focus:border-[#159447] focus:outline-none focus:ring-2 focus:ring-[#159447]/20"
                        />
                      </div>
                    </div>
                  )
                })}
              </div>
            )}

            <div className="pt-3 border-t border-slate-100 space-y-3">
              <h3 className="text-sm font-bold text-[#172135]">
                Tautan Media Sosial Resmi
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="hf-social-fb"
                    className="block text-[11px] font-bold uppercase text-[#566276] mb-1"
                  >
                    Facebook URL
                  </label>
                  <input
                    id="hf-social-fb"
                    type="url"
                    value={formData.socialLinks.facebook}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        socialLinks: {
                          ...prev.socialLinks,
                          facebook: e.target.value,
                        },
                      }))
                    }
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-[#172135]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="hf-social-x"
                    className="block text-[11px] font-bold uppercase text-[#566276] mb-1"
                  >
                    X (Twitter) URL
                  </label>
                  <input
                    id="hf-social-x"
                    type="url"
                    value={formData.socialLinks.x}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        socialLinks: {
                          ...prev.socialLinks,
                          x: e.target.value,
                        },
                      }))
                    }
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-[#172135]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="hf-social-ig"
                    className="block text-[11px] font-bold uppercase text-[#566276] mb-1"
                  >
                    Instagram URL
                  </label>
                  <input
                    id="hf-social-ig"
                    type="url"
                    value={formData.socialLinks.instagram}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        socialLinks: {
                          ...prev.socialLinks,
                          instagram: e.target.value,
                        },
                      }))
                    }
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-[#172135]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="hf-social-yt"
                    className="block text-[11px] font-bold uppercase text-[#566276] mb-1"
                  >
                    YouTube Channel URL
                  </label>
                  <input
                    id="hf-social-yt"
                    type="url"
                    value={formData.socialLinks.youtube}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        socialLinks: {
                          ...prev.socialLinks,
                          youtube: e.target.value,
                        },
                      }))
                    }
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-[#172135]"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Footer Actions */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
        {!showResetConfirm ? (
          <button
            type="button"
            onClick={() => setShowResetConfirm(true)}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#566276] hover:bg-slate-50 hover:text-[#172135] transition-colors cursor-pointer min-h-[44px]"
          >
            <RotateCcw size={15} aria-hidden="true" />
            Reset ke Default
          </button>
        ) : (
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-red-600">
              Kembalikan Header & Footer ke bawaan?
            </span>
            <button
              type="button"
              onClick={handleConfirmReset}
              disabled={isResetting}
              className="rounded-lg bg-red-600 px-3 py-2 text-xs font-semibold text-white hover:bg-red-700 cursor-pointer min-h-[38px]"
            >
              {isResetting ? 'Mereset...' : 'Ya, Reset'}
            </button>
            <button
              type="button"
              onClick={() => setShowResetConfirm(false)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer min-h-[38px]"
            >
              Batal
            </button>
          </div>
        )}

        <button
          type="submit"
          disabled={isSaving}
          className="inline-flex items-center gap-2 rounded-xl bg-[#159447] px-6 py-2.5 text-xs sm:text-sm font-bold text-white shadow-sm hover:bg-[#0f7a36] disabled:opacity-60 transition-colors cursor-pointer min-h-[44px]"
        >
          <Save size={16} aria-hidden="true" />
          {isSaving ? 'Menyimpan...' : 'Simpan Perubahan'}
        </button>
      </div>
    </form>
  )
}
