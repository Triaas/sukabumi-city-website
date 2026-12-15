import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft, Calendar, User, Eye } from 'lucide-react'
import ShareButtons from '@/components/ShareButtons'
import ArticleTtsButton from '@/components/tts/ArticleTtsButton'
import { getCurrentUser } from '@/lib/auth'
import {
  sanitizeRichTextHtml,
  sanitizeSafeUrl,
} from '@/lib/security/sanitize'
import {
  getAnnouncementBySlug,
  getAnnouncements,
  getPengumumanDetailBySlug,
} from '@/lib/announcements'
import { stripHtmlToExcerpt } from '@/lib/site-url'

export const dynamic = 'force-dynamic'

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>
}): Promise<Metadata> {
  const { slug } = await params
  const cmsAnnouncement = await getPengumumanDetailBySlug(slug, false)
  const legacyAnnouncement = cmsAnnouncement
    ? null
    : await getAnnouncementBySlug(slug)
  const announcement = cmsAnnouncement ?? legacyAnnouncement

  if (!announcement) {
    return {
      title: 'Pengumuman Tidak Ditemukan | Pemerintah Kota Sukabumi',
      robots: { index: false, follow: false },
    }
  }

  const description =
    stripHtmlToExcerpt(announcement.content, 160) ||
    `Pengumuman resmi Pemerintah Kota Sukabumi: ${announcement.title}`
  const coverImage =
    cmsAnnouncement?.thumbnailUrl || '/images/toa_pengumuman.jpg'

  return {
    title: `${announcement.title} | Pengumuman Pemerintah Kota Sukabumi`,
    description,
    openGraph: {
      type: 'article',
      locale: 'id_ID',
      title: announcement.title,
      description,
      images: [
        {
          url: coverImage,
          alt: announcement.title,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: announcement.title,
      description,
      images: [coverImage],
    },
  }
}

export default async function AnnouncementDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>
  searchParams?: Promise<{ preview?: string }>
}) {
  const { slug } = await params
  const resolvedSearch = searchParams ? await searchParams : {}
  const requestedPreview = resolvedSearch.preview === 'true'

  let canPreview = false
  if (requestedPreview) {
    const user = await getCurrentUser()
    canPreview = Boolean(
      user &&
        !user.mustChangePassword &&
        !user.isPasswordExpired &&
        (user.role === 'SUPER_ADMIN' || user.role === 'ADMIN_PENGUMUMAN')
    )
  }

  const [cmsAnnouncement, allAnnouncements] = await Promise.all([
    getPengumumanDetailBySlug(slug, canPreview),
    getAnnouncements(),
  ])
  const legacyAnnouncement = cmsAnnouncement
    ? null
    : await getAnnouncementBySlug(slug)
  const announcement = cmsAnnouncement ?? legacyAnnouncement
  const isDraftPreview = canPreview && cmsAnnouncement?.status === 'DRAFT'

  const otherAnnouncements = allAnnouncements
    .filter((item) => item.slug !== slug)
    .slice(0, 4)

  if (!announcement) {
    notFound()
  }

  // 1. Ekstrak URL PDF dari shortcode [embeddoc]
  const shortcodeRegex = /\[embeddoc\s+url="([^"]+)"[^\]]*\]/i
  const match = announcement.content.match(shortcodeRegex)
  let pdfUrl = match ? match[1] : null

  // Pengumuman dari CMS menyimpan lampiran di kolom tersendiri
  if (!pdfUrl && cmsAnnouncement?.attachmentUrl) {
    pdfUrl = cmsAnnouncement.attachmentUrl
  }

  // 2. Ubah URL absolut web lama menjadi relative path (lokal Next.js)
  if (pdfUrl) {
    pdfUrl = pdfUrl.replace('https://portal.sukabumikota.go.id', '')
    // Jika format URL di database pakai http:// juga, bersihkan sekalian:
    pdfUrl = pdfUrl.replace('http://portal.sukabumikota.go.id', '')
    pdfUrl =
      sanitizeSafeUrl(pdfUrl, {
        allowRelative: true,
        allowHttp: true,
        allowHash: false,
        fallback: '',
      }) || null
  }

  // 3. Bersihkan teks shortcode dari konten agar tidak muncul di layar
  let rawCleanContent = announcement.content.replace(shortcodeRegex, '')

  // 4. Tentukan nama & foto profil penulis:
  //    CMS memakai akun pembuat (public.users); arsip lama (wp_posts) cek regex Penulis/Reporter -> wp_users -> fallback instansi.
  let authorName = announcement.authorName || 'Diskominfo Kota Sukabumi'
  const authorAvatarUrl = cmsAnnouncement ? announcement.authorAvatarUrl || null : null

  if (!cmsAnnouncement) {
    const authorRegex = /(?:Reporter|Penulis)\s*:\s*([A-Za-z\s'.,]+)/i
    const authorMatch = rawCleanContent.match(authorRegex)
    if (authorMatch && authorMatch[1]) {
      const extractedName = authorMatch[1].trim()
      if (extractedName) {
        authorName = extractedName
        const pRegex = new RegExp(
          `<p>(?:<strong>|<b>|<em>|<i>|\\s)*(?:Reporter|Penulis)\\s*:\\s*${extractedName.replace(/\s+/g, '\\s*')}(?:<\\/strong>|<\\/b>|<\\/em>|<\\/i>|\\s)*<\\/p>`,
          'i'
        )
        if (pRegex.test(rawCleanContent)) {
          rawCleanContent = rawCleanContent.replace(pRegex, '')
        } else {
          rawCleanContent = rawCleanContent.replace(authorRegex, '')
        }
      }
    }
  }

  const cleanContent = sanitizeRichTextHtml(rawCleanContent)

  return (
    <main className="min-h-screen bg-gradient-to-b from-slate-50 to-white">
      {/* Spacer Navbar */}
      <div className="h-28 sm:h-32 md:h-36 bg-[#1b293c]"></div>

      {isDraftPreview && (
        <div className="bg-amber-50 border-b border-amber-200/90 text-amber-900 shadow-2xs">
          <div className="container mx-auto px-4 md:px-8 lg:px-12 max-w-[1200px] py-3.5 sm:py-4 flex items-center gap-2.5 text-xs sm:text-sm font-semibold">
            <Eye size={17} className="text-amber-600 shrink-0" aria-hidden="true" />
            <span>
              Mode Pratinjau: pengumuman ini masih berstatus Draf dan belum tampil untuk publik.
            </span>
          </div>
        </div>
      )}

      {/* Article Body */}
      <section className="py-12 md:py-16">
        <div className="container mx-auto px-4 md:px-8 lg:px-12 max-w-[1200px]">
          <div className="mb-8">
            <Link href="/pengumuman" className="inline-flex items-center gap-2 text-[#159447] font-bold hover:text-[#0f7a36] transition-colors">
              <ArrowLeft size={18} /> Kembali ke Pengumuman
            </Link>
          </div>
          <div className="w-full">
            <div className="bg-white rounded-2xl shadow-lg p-8 md:p-12">

              {/* Title & Meta */}
              <div className="mb-10">
                <h1 className="text-2xl md:text-3xl lg:text-4xl font-medium text-[#1d293d] leading-tight mb-6">
                  {announcement.title}
                </h1>

                <div className="flex flex-wrap items-center gap-4 text-sm font-medium text-slate-500 mb-6">
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar size={16} /> {announcement.date}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <User size={16} /> Diskominfo Kota Sukabumi
                  </span>
                </div>

                {/* Share & Audio Action Bar */}
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <ShareButtons title={announcement.title} />
                  <ArticleTtsButton
                    title={announcement.title}
                    htmlContent={cleanContent}
                    label="Dengarkan Pengumuman"
                  />
                </div>
              </div>

              {/* Text Content Bersih */}
              <article
                className="prose prose-lg prose-slate max-w-none text-[#334155] leading-relaxed [&>p]:mb-4 [&>ul]:list-disc [&>ul]:pl-5 [&>ol]:list-decimal [&>ol]:pl-5"
                dangerouslySetInnerHTML={{ __html: cleanContent }}
              />

              <br />

              {/* File Preview Box */}
              {pdfUrl && (
                <div className="mb-10 w-full h-[400px] md:h-[500px] rounded-xl overflow-hidden shadow-sm border border-slate-200 bg-slate-100 flex flex-col">
                  <iframe
                    src={pdfUrl}
                    className="w-full flex-1 border-0"
                    title="Lampiran Pengumuman"
                  />
                </div>
              )}

              {/* Kartu Penulis */}
              <div className="mt-8 bg-slate-50 rounded-xl p-4 md:p-5 border border-slate-100 flex flex-col w-full sm:w-fit">
                <h3 className="text-sm font-bold text-[#1d293d] mb-3">Penulis</h3>
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-full bg-slate-300 flex items-center justify-center overflow-hidden shrink-0 border border-slate-200">
                    {authorAvatarUrl ? (
                      <img
                        src={authorAvatarUrl}
                        alt={`Foto profil ${authorName}`}
                        width={48}
                        height={48}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <User size={24} className="text-white" aria-hidden="true" />
                    )}
                  </div>
                  <div className="flex flex-col">
                    <span className="font-bold text-[#159447] text-base">
                      {authorName}
                    </span>
                  </div>
                </div>
              </div>

            </div>
          </div>

          {/* Pengumuman Lainnya */}
          {otherAnnouncements && otherAnnouncements.length > 0 && (
            <div className="mt-12 w-full">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-2xl font-bold text-[#1d293d]">Pengumuman Lainnya</h2>
                <Link
                  href="/pengumuman"
                  className="text-sm font-bold text-[#159447] hover:text-[#0f7a36] transition-colors"
                >
                  Lihat Semua →
                </Link>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                {otherAnnouncements.map((item) => (
                  <Link
                    href={`/pengumuman/${item.slug}`}
                    key={item.slug}
                    data-tts={
                      item.date
                        ? `${item.title} || Pengumuman ini dirilis pada tanggal ${item.date}`
                        : item.title
                    }
                    className="group p-1.5 rounded-[22px] bg-slate-200/55 border border-slate-300/70 backdrop-blur-sm transition-all duration-300 hover:bg-[#159447]/10 hover:border-[#159447]/35 hover:shadow-lg flex flex-col cursor-pointer"
                  >
                    <div className="flex flex-col flex-1 rounded-2xl bg-white border border-slate-200/90 overflow-hidden shadow-sm transition-all duration-300 group-hover:border-[#159447]/40">
                      <div className="h-36 bg-slate-200 flex items-center justify-center overflow-hidden">
                        <img
                          src={item.image || '/images/toa_pengumuman.jpg'}
                          alt={item.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      </div>
                      <div className="p-4 flex flex-col flex-1">
                        <div className="text-xs font-bold text-[#159447] mb-2 uppercase tracking-wider">
                          Pengumuman
                        </div>
                        <h3 className="text-sm font-semibold text-[#1d293d] mb-3 leading-snug group-hover:text-[#159447] transition-colors line-clamp-3 flex-1">
                          {item.title}
                        </h3>
                        <div className="mt-auto text-xs font-medium text-slate-500">
                          {item.date}
                        </div>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>
    </main>
  )
}