'use client'


import { useState, useRef, useEffect } from 'react'
import Link from 'next/link'
import { ArrowLeft, Image as ImageIcon, Search, X } from 'lucide-react'
import { getAnnouncements, AnnouncementItem } from '@/lib/announcements'
import Pagination from '@/components/Pagination'

export default function PengumumanPage() {
  const [announcements, setAnnouncements] = useState<AnnouncementItem[]>([])
  const [isLoading, setIsLoading] = useState(true)

  // State untuk Pagination
  const [currentPage, setCurrentPage] = useState(1)
  const itemsPerPage = 8
  const [searchQuery, setSearchQuery] = useState('')

  // Ambil data pengumuman saat halaman pertama kali dibuka
  useEffect(() => {
    async function fetchData() {
      setIsLoading(true)
      const data = await getAnnouncements()
      setAnnouncements(data)
      setIsLoading(false)
    }
    fetchData()
  }, [])

  // Ref untuk scroll ke section pengumuman saat ganti halaman
  const contentRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (currentPage > 1) {
      contentRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }, [currentPage])

  const normalizedQuery = searchQuery.trim().toLowerCase()
  const filteredAnnouncements = normalizedQuery
    ? announcements.filter((a) => (a.title || '').toLowerCase().includes(normalizedQuery))
    : announcements

  const totalPages = Math.ceil(filteredAnnouncements.length / itemsPerPage)

  const currentAnnouncements = filteredAnnouncements.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  )

  return (
    <main className="min-h-screen bg-white">
      {/* Hero Banner */}
      <section
        className="relative text-white pt-36 pb-20 md:pt-44 md:pb-28 bg-cover bg-center bg-no-repeat"
        style={{ backgroundImage: `url('/images/tugu-kota.webp')` }}
      >
        <div className="absolute inset-0 z-0 bg-slate-900/65" />

        <div className="container mx-auto px-4 md:px-8 lg:px-12 max-w-[1400px] relative z-10">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-white/90 hover:text-white mb-6 transition-colors duration-200"
          >
            <ArrowLeft size={20} />
            <span className="font-medium">Kembali ke Beranda</span>
          </Link>
          <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold mb-4">Pengumuman</h1>
          <p className="text-lg md:text-xl text-white/90 max-w-3xl">
            Pusat informasi dan pengumuman resmi terbaru dari Pemerintah Kota Sukabumi.
          </p>
        </div>
      </section>

      {/* Content List */}
      <div className="bg-white bg-rereng-kujang py-12 px-4 md:px-8 lg:px-12">
        <div className="relative z-10 mx-auto max-w-[1400px]">
          {/* Search Bar */}
          <div className="mb-10 pb-4 border-b border-slate-200 flex sm:justify-start">
            <div className="relative w-full sm:w-80">
              <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
              <input
                id="search-pengumuman"
                type="text"
                value={searchQuery}
                onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1) }}
                placeholder="Cari judul pengumuman..."
                className="w-full pl-11 pr-10 py-3 rounded-xl text-sm font-medium bg-white text-slate-700 border-2 border-slate-200 placeholder:text-slate-400 focus:outline-none focus:border-[#159447] transition-all shadow-sm"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => { setSearchQuery(''); setCurrentPage(1) }}
                  aria-label="Hapus pencarian"
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-full text-slate-400 hover:text-[#159447] hover:bg-slate-100 transition-colors"
                >
                  <X size={16} />
                </button>
              )}
            </div>
          </div>

          <div ref={contentRef} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-6 min-h-[400px] content-start">
            {isLoading ? (
              <>
                {Array.from({ length: 8 }).map((_, i) => (
                  <div
                    key={i}
                    className="p-1 sm:p-1.5 rounded-2xl sm:rounded-[22px] bg-slate-200/25 border border-slate-300/75 flex flex-col"
                  >
                    <div className="flex flex-row sm:flex-col flex-1 rounded-xl sm:rounded-2xl bg-white border border-slate-200/90 overflow-hidden shadow-sm animate-pulse">
                      <div className="w-24 h-24 sm:w-full sm:h-36 shrink-0 bg-slate-200 flex items-center justify-center overflow-hidden">
                        <ImageIcon size={28} className="text-slate-300 opacity-50" />
                      </div>
                      <div className="p-2.5 sm:p-4 flex flex-col flex-1 min-w-0">
                        <div className="h-3 w-20 bg-slate-200 rounded mb-1.5 sm:mb-2" />
                        <div className="h-3.5 sm:h-4 w-full bg-slate-200 rounded mb-1.5 sm:mb-2" />
                        <div className="h-3.5 sm:h-4 w-3/4 bg-slate-200 rounded mb-2 sm:mb-4" />
                        <div className="h-3 w-24 bg-slate-200 rounded mt-auto" />
                      </div>
                    </div>
                  </div>
                ))}
              </>
            ) : currentAnnouncements.length > 0 ? (
              currentAnnouncements.map((item) => (
                /* Outer Transparent Wrapper (Double-Bezel) */
                <Link
                  href={`/pengumuman/${item.slug}`}
                  key={item.slug}
                  data-tts={
                    item.date
                      ? `${item.title} || Pengumuman ini dirilis pada tanggal ${item.date}`
                      : item.title
                  }
                  className="group p-1 sm:p-1.5 rounded-2xl sm:rounded-[22px] bg-slate-200/25 border border-slate-300/75 transition-all duration-300 hover:bg-[#159447]/10 hover:border-[#159447]/35 hover:shadow-lg flex flex-col cursor-pointer"
                >
                  {/* Inner Main Card */}
                  <div className="flex flex-row sm:flex-col flex-1 rounded-xl sm:rounded-2xl bg-white border border-slate-200/90 overflow-hidden shadow-sm transition-all duration-300 group-hover:border-[#159447]/40">
                    <div className="w-24 h-24 sm:w-full sm:h-36 shrink-0 bg-[#fffbeb] flex items-center justify-center overflow-hidden">
                      <img
                        src={item.image || '/images/toa_pengumuman.jpg'}
                        alt={item.title}
                        onError={(e) => {
                          e.currentTarget.onerror = null
                          e.currentTarget.src = '/images/toa_pengumuman.jpg'
                        }}
                        className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-300"
                      />
                    </div>
                    <div className="p-2.5 sm:p-4 flex flex-col flex-1 min-w-0">
                      <div className="text-[10px] sm:text-xs font-bold text-[#159447] mb-1 sm:mb-2 uppercase tracking-wider truncate">
                        Pengumuman
                      </div>
                      <h3 className="text-xs sm:text-sm font-semibold text-[#1d293d] leading-snug group-hover:text-[#159447] transition-colors line-clamp-2 sm:line-clamp-3 sm:min-h-[4.125em] flex-1">
                        {item.title}
                      </h3>
                      <div className="mt-1.5 sm:mt-3 text-[11px] sm:text-xs font-medium text-slate-500">
                        {item.date}
                      </div>
                    </div>
                  </div>
                </Link>
              ))
            ) : (
              <div className="col-span-full text-center py-12 text-slate-500 font-medium">
                {normalizedQuery ? `Tidak ada pengumuman dengan judul "${searchQuery.trim()}".` : 'Belum ada pengumuman.'}
              </div>
            )}
          </div>

          {/* Navigasi Pagination */}
          {!isLoading && (
            <Pagination
              currentPage={currentPage}
              totalPages={totalPages}
              onPageChange={setCurrentPage}
            />
          )}
        </div>
      </div>
    </main>
  )
}