import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft, Calendar, User, Eye, Image as ImageIcon } from 'lucide-react'
import ShareButtons from '@/components/ShareButtons'
import ArticleTtsButton from '@/components/tts/ArticleTtsButton'
import { getCurrentUser } from '@/lib/auth'
import { getNewsBySlug, getRelatedNews } from '@/lib/db'
import { sanitizeRichTextHtml } from '@/lib/security/sanitize'
import { stripHtmlToExcerpt } from '@/lib/site-url'
import FallbackImage from '@/components/FallbackImage'

export const dynamic = 'force-dynamic'

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>
}): Promise<Metadata> {
  const { slug } = await params
  const article = await getNewsBySlug(slug)

  if (!article) {
    return {
      title: 'Berita Tidak Ditemukan | Pemerintah Kota Sukabumi',
      robots: { index: false, follow: false },
    }
  }

  const description =
    stripHtmlToExcerpt(article.content, 160) ||
    `Berita resmi Pemerintah Kota Sukabumi: ${article.title}`
  const coverImage = article.image || '/images/Lambang_Kota_Sukabumi.png'

  return {
    title: `${article.title} | Pemerintah Kota Sukabumi`,
    description,
    openGraph: {
      type: 'article',
      locale: 'id_ID',
      title: article.title,
      description,
      images: [
        {
          url: coverImage,
          alt: article.caption || article.title,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: article.title,
      description,
      images: [coverImage],
    },
  }
}

export default async function ArticlePage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>
  searchParams?: Promise<{ preview?: string }>
}) {
  const { slug } = await params
  const resolvedSearchParams = searchParams ? await searchParams : {}
  const requestedPreview = resolvedSearchParams.preview === 'true'

  let previewContext: {
    id: number
    name: string
    role: 'SUPER_ADMIN' | 'ADMIN_BERITA' | 'REPORTER'
  } | null = null

  if (requestedPreview) {
    const user = await getCurrentUser()
    if (
      user &&
      !user.mustChangePassword &&
      !user.isPasswordExpired &&
      (user.role === 'SUPER_ADMIN' ||
        user.role === 'ADMIN_BERITA' ||
        user.role === 'REPORTER')
    ) {
      previewContext = {
        id: user.id,
        name: user.name,
        role: user.role,
      }
    }
  }

  const isPreview = Boolean(previewContext)
  const article = await getNewsBySlug(slug, previewContext)

  if (!article) {
    notFound()
  }

  // Ekstrak nama reporter dari konten HTML dan bersihkan dari artikel
  let reporterName = article.author || 'Diskominfo Kota Sukabumi';
  let cleanContent = article.content;

  const reporterRegex = /(?:Reporter|Penulis)\s*:\s*([A-Za-z\s'.,]+)/i;
  const match = cleanContent.match(reporterRegex);

  if (match && match[1]) {
    reporterName = match[1].trim();
    // Coba hapus seluruh tag <p> yang hanya berisi teks reporter/penulis
    const pRegex = new RegExp(
      `<p>(?:<strong>|<b>|<em>|<i>|\\s)*(?:Reporter|Penulis)\\s*:\\s*${reporterName.replace(/\s+/g, '\\s*')}(?:<\\/strong>|<\\/b>|<\\/em>|<\\/i>|\\s)*<\\/p>`,
      'i'
    );
    if (pRegex.test(cleanContent)) {
      cleanContent = cleanContent.replace(pRegex, '');
    } else {
      cleanContent = cleanContent.replace(reporterRegex, '');
    }
  }

  const reporterAvatarUrl =
    !match || reporterName.toLowerCase() === (article.author || '').toLowerCase()
      ? article.authorAvatarUrl || null
      : null;

  const mainCategory = article.categories && article.categories.length > 0 ? article.categories[0] : 'Umum';
  const relatedNews = await getRelatedNews(mainCategory, slug);

  return (
    <main className="min-h-screen bg-gradient-to-b from-slate-50 to-white">
      {/* Spacer Navbar */}
      <div className="h-28 sm:h-32 md:h-36 bg-[#1b293c]"></div>

      {isPreview && article.status !== 'PUBLISHED' && (
        <div className="bg-amber-50 border-b border-amber-200/90 text-amber-900 shadow-2xs">
          <div className="container mx-auto px-4 md:px-8 lg:px-12 max-w-[1200px] py-3.5 sm:py-4 flex items-center gap-2.5 text-xs sm:text-sm font-semibold">
            <Eye size={17} className="text-amber-600 shrink-0" aria-hidden="true" />
            <span>
              Mode Pratinjau: naskah berita ini masih berstatus{' '}
              {article.status === 'SUBMITTED' ? 'Perlu Peninjauan' : 'Draf'} dan belum tampil untuk publik.
            </span>
          </div>
        </div>
      )}

      <section className="py-12 md:py-16">
        <div className="container mx-auto px-4 md:px-8 lg:px-12 max-w-[1200px]">
          <div className="mb-8">
            <Link
              href="/berita"
              className="inline-flex items-center gap-2 text-[#159447] font-bold hover:text-[#0f7a36] transition-colors"
            >
              <ArrowLeft size={18} /> Kembali ke Berita
            </Link>
          </div>

          <div className="w-full">
            <div className="bg-white rounded-2xl shadow-lg p-8 md:p-12">

              {/* Title & Meta */}
              <div className="mb-8">
                <h1 className="text-2xl md:text-3xl lg:text-4xl font-medium text-[#1d293d] leading-tight mb-6">
                  {article.title}
                </h1>

                <div className="flex flex-wrap items-center gap-4 text-sm font-medium text-slate-500 mb-6">
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar size={16} /> {article.date}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <User size={16} /> {article.author}
                  </span>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4">
                  <ShareButtons title={article.title} />
                  <ArticleTtsButton
                    title={article.title}
                    htmlContent={cleanContent}
                    label="Dengarkan Berita"
                  />
                </div>
              </div>

              {/* Featured Image */}
              <figure className="mb-10 w-full">
                <div className="relative w-fit max-w-full mx-auto rounded-xl overflow-hidden shadow-sm mb-3 border border-slate-200 bg-slate-100 flex items-center justify-center">
                  {article.image ? (
                    <FallbackImage
                      src={article.image}
                      alt={article.caption || article.title}
                      className="w-auto max-w-full h-auto max-h-[455px] block"
                    />
                  ) : (
                    <div className="flex flex-col items-center justify-center text-slate-400 h-[300px] md:h-[450px] w-full">
                      <ImageIcon size={48} opacity={0.5} />
                      <span className="mt-2 text-sm">Tidak ada gambar sampul</span>
                    </div>
                  )}

                  {article.sourceCredit && (
                    <span className="absolute bottom-3 right-3 rounded-md bg-black/70 px-2.5 py-1 text-[11px] font-medium tracking-wide text-white backdrop-blur-xs">
                      {article.sourceCredit}
                    </span>
                  )}
                </div>

                {article.caption && (
                  <figcaption className="text-center text-xs md:text-sm text-slate-500 leading-relaxed">
                    {article.caption}
                  </figcaption>
                )}
              </figure>

              {/* Content Typography dengan dangerouslySetInnerHTML */}
              <article
                className="prose prose-lg prose-slate max-w-none text-[#29364a] leading-relaxed [&>p]:mb-6 [&_img]:rounded-xl [&_img]:my-8 [&>iframe]:w-full [&>iframe]:rounded-xl"
                dangerouslySetInnerHTML={{ __html: sanitizeRichTextHtml(cleanContent) }}
              />

              {/* Category Tags */}
              {article.categories && article.categories.length > 0 && (
                <div className="mt-10 pt-8 border-t border-slate-100">
                  <div className="flex flex-wrap items-center gap-3">
                    {article.categories.map((cat) => (
                      <Link
                        key={cat}
                        href={`/berita?category=${encodeURIComponent(cat)}`}
                        className="
                          inline-flex items-center px-4 py-1.5
                          rounded-full border border-slate-200 bg-slate-50
                          text-sm font-semibold text-slate-600
                          hover:border-[#159447] hover:bg-[#f0fdf4] hover:text-[#159447]
                          transition-all duration-200 cursor-pointer
                        "
                      >
                        {cat}
                      </Link>
                    ))}
                  </div>
                </div>
              )}

              {/* Reporter Card */}
              <div className="mt-8 bg-slate-50 rounded-xl p-4 md:p-5 border border-slate-100 flex flex-col w-full sm:w-fit">
                <h3 className="text-sm font-bold text-[#1d293d] mb-3">Reporter</h3>
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-full bg-slate-300 flex items-center justify-center overflow-hidden shrink-0 border border-slate-200">
                    {reporterAvatarUrl ? (
                      <img
                        src={reporterAvatarUrl}
                        alt={`Foto profil ${reporterName}`}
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
                      {reporterName}
                    </span>
                  </div>
                </div>
              </div>

            </div>
          </div>

          {/* Berita Terkait */}
          {relatedNews && relatedNews.length > 0 && (
            <div className="mt-12 w-full">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-2xl font-bold text-[#1d293d]">Berita Terkait</h2>
                <Link
                  href={
                    article.categories && article.categories.length > 0
                      ? `/berita?category=${encodeURIComponent(article.categories[0])}`
                      : '/berita'
                  }
                  className="text-sm font-bold text-[#159447] hover:text-[#0f7a36] transition-colors"
                >
                  Lihat Semua →
                </Link>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                {relatedNews.map((news: any, index: number) => (
                  /* Outer Transparent Wrapper (Double-Bezel) */
                  <Link
                    href={`/berita/${news.slug}`}
                    key={index}
                    data-tts={
                      news.date
                        ? `${news.title} || Berita ini dirilis pada tanggal ${news.date}`
                        : news.title
                    }
                    className="group p-1.5 rounded-[22px] bg-slate-200/55 border border-slate-300/70 backdrop-blur-sm transition-all duration-300 hover:bg-[#159447]/10 hover:border-[#159447]/35 hover:shadow-lg flex flex-col"
                  >
                    {/* Inner Main Card */}
                    <div className="flex flex-col flex-1 rounded-2xl bg-white border border-slate-200/90 overflow-hidden shadow-sm transition-all duration-300 group-hover:border-[#159447]/40">
                      <div className="h-40 bg-slate-100 flex items-center justify-center overflow-hidden">
                        {news.image ? (
                          <FallbackImage src={news.image} alt={news.title} className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-300" />
                        ) : (
                          <ImageIcon size={40} className="text-slate-300" />
                        )}
                      </div>
                      <div className="p-5 flex flex-col flex-1">
                        <div className="flex items-center gap-2 text-xs font-bold text-[#159447] mb-3 uppercase tracking-wider">
                          <span>{news.category.split(',')[0]}</span>
                        </div>
                        <h3 className="text-sm font-semibold text-[#1d293d] mb-4 leading-snug group-hover:text-[#159447] transition-colors line-clamp-3">
                          {news.title}
                        </h3>
                        <div className="mt-auto text-xs font-medium text-slate-500">{news.date}</div>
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