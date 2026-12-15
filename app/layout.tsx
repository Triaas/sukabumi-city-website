import type { Metadata, Viewport } from 'next'
import Script from 'next/script'
import { getSiteBaseUrl } from '@/lib/site-url'
import './globals.css'

const GA_MEASUREMENT_ID_REGEX = /^G-[A-Z0-9]+$/i

function getGaMeasurementId(): string | null {
  const raw = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID?.trim() || ''
  return GA_MEASUREMENT_ID_REGEX.test(raw) ? raw : null
}

const siteUrl = getSiteBaseUrl()

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: 'Pemerintah Kota Sukabumi | Website Resmi',
  description:
    'Portal resmi Pemerintah Kota Sukabumi: layanan informasi publik, berita daerah, pengumuman, profil kota, dan transparansi dokumen.',
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: 'any' },
      { url: '/icon.png', type: 'image/png' },
    ],
    shortcut: '/favicon.ico',
    apple: '/apple-icon.png',
  },
  openGraph: {
    type: 'website',
    locale: 'id_ID',
    url: siteUrl,
    siteName: 'Pemerintah Kota Sukabumi',
    title: 'Pemerintah Kota Sukabumi | Website Resmi',
    description:
      'Portal resmi Pemerintah Kota Sukabumi: layanan informasi publik, berita daerah, pengumuman, profil kota, dan transparansi dokumen.',
    images: [
      {
        url: '/images/Lambang_Kota_Sukabumi.png',
        alt: 'Lambang Pemerintah Kota Sukabumi',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Pemerintah Kota Sukabumi | Website Resmi',
    description:
      'Portal resmi Pemerintah Kota Sukabumi: layanan informasi publik, berita daerah, pengumuman, profil kota, dan transparansi dokumen.',
    images: ['/images/Lambang_Kota_Sukabumi.png'],
  },
}

export const viewport: Viewport = {
  colorScheme: 'light dark',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: 'white' },
    { media: '(prefers-color-scheme: dark)', color: 'black' },
  ],
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  const gaMeasurementId =
    process.env.NODE_ENV === 'production' ? getGaMeasurementId() : null

  return (
    <html lang="id" className="bg-white">
      <body className="antialiased">
        {children}

        {gaMeasurementId && (
          <>
            <Script
              src={`https://www.googletagmanager.com/gtag/js?id=${gaMeasurementId}`}
              strategy="afterInteractive"
            />
            <Script id="ga4-init" strategy="afterInteractive">
              {`window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());
gtag('config', '${gaMeasurementId}');`}
            </Script>
          </>
        )}
      </body>
    </html>
  )
}
