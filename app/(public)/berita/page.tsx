import type { Metadata } from 'next'
import { Suspense } from 'react'
import { getAllNews, getAvailableCategories } from '@/lib/db'
import BeritaClient from './BeritaClient'

export const revalidate = 180 // Menyimpan halaman di memori selama 180 detik

export const metadata: Metadata = {
  title: 'Berita | Pemerintah Kota Sukabumi',
  description:
    'Kumpulan berita resmi, kegiatan pemerintahan, dan informasi publik terbaru Pemerintah Kota Sukabumi.',
  openGraph: {
    title: 'Berita | Pemerintah Kota Sukabumi',
    description:
      'Kumpulan berita resmi, kegiatan pemerintahan, dan informasi publik terbaru Pemerintah Kota Sukabumi.',
  },
}

export default async function BeritaPage() {
  const [newsData, availableCategories] = await Promise.all([
    getAllNews(),
    getAvailableCategories(),
  ])

  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center text-slate-500">Memuat berita...</div>}>
      <BeritaClient
        initialNews={newsData}
        availableCategories={availableCategories}
      />
    </Suspense>
  )
}