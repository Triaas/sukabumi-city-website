'use client'

import { MapPin, Phone, Mail, Building2, ArrowUpRight } from 'lucide-react'
import type { HeaderFooterSettings } from '@/lib/site-settings/types'
import {
  DEFAULT_HEADER_FOOTER_SETTINGS,
  MAX_RELATED_LINKS,
} from '@/lib/site-settings/defaults'
import { sanitizeSafeUrl } from '@/lib/security/sanitize'

function FacebookLogo() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
      <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
    </svg>
  )
}

function XLogo() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24h-6.657l-5.207-6.807-5.974 6.807H2.882l7.73-8.835L1.08 2.25h6.82l4.713 6.231 5.45-6.231zM17.552 20.522h1.833L6.281 4.09H4.33l13.222 16.432z" />
    </svg>
  )
}

function InstagramLogo() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="20"
      height="20"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
    </svg>
  )
}

function YoutubeLogo() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
      <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
    </svg>
  )
}

export function Footer({
  settings = DEFAULT_HEADER_FOOTER_SETTINGS,
}: {
  settings?: HeaderFooterSettings
}) {
  const safeMapsUrl = sanitizeSafeUrl(settings.mapsUrl, {
    allowRelative: true,
    allowHttp: true,
    allowHash: true,
    fallback: '#',
  })
  const safeFacebookUrl = sanitizeSafeUrl(settings.socialLinks.facebook, {
    allowRelative: false,
    allowHttp: true,
    fallback: '',
  })
  const safeXUrl = sanitizeSafeUrl(settings.socialLinks.x, {
    allowRelative: false,
    allowHttp: true,
    fallback: '',
  })
  const safeInstagramUrl = sanitizeSafeUrl(settings.socialLinks.instagram, {
    allowRelative: false,
    allowHttp: true,
    fallback: '',
  })
  const safeYoutubeUrl = sanitizeSafeUrl(settings.socialLinks.youtube, {
    allowRelative: false,
    allowHttp: true,
    fallback: '',
  })
  const safeManagedByUrl = sanitizeSafeUrl(settings.managedByUrl, {
    allowRelative: true,
    allowHttp: true,
    allowHash: true,
    fallback: '#',
  })

  return (
    <footer id="footer" className="border-t-4 border-[#159447] bg-[#17253a] px-4 py-16 text-white md:px-8 lg:px-12 relative overflow-hidden">
      <div className="footer-dots absolute inset-0 pointer-events-none opacity-100" />

      <div className="relative z-10 mx-auto max-w-[1400px] px-6">
        <div className="grid gap-12 md:grid-cols-4">
          <div>
            <div className="flex items-center gap-4">
              <img
                src={
                  settings.headerLogoUrl ||
                  settings.footerLogoUrl ||
                  '/images/Lambang_Kota_Sukabumi.png'
                }
                alt={settings.orgName || 'Lambang Kota Sukabumi'}
                width={64}
                height={64}
                className="h-16 w-16 shrink-0 object-contain"
              />
              <div className="flex flex-col justify-center">
                <p className="text-[11px] font-semibold tracking-[0.14em] text-white/75 leading-tight whitespace-nowrap">
                  {settings.topLabel}
                </p>
                <h3 className="text-base sm:text-lg font-bold leading-snug whitespace-nowrap">
                  {settings.orgName}
                </h3>
                <p className="font-serif text-xs sm:text-sm italic text-[#f4ce4b] leading-tight whitespace-nowrap mt-0.5">
                  {settings.mottoText}
                </p>
              </div>
            </div>
            <p className="mt-4 text-sm leading-relaxed text-white/70">
              {settings.footerDescription}
            </p>
            <div className="mt-6 flex flex-col gap-5 text-sm leading-relaxed text-white/80">
              <a
                href={safeMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="group cursor-pointer hover:text-green-400 transition-colors inline-flex items-start gap-3"
              >
                <MapPin className="shrink-0 text-[#f04c71] group-hover:text-green-400 transition-colors mt-1" />
                <span>{settings.addressText}</span>
              </a>
              <a
                href={`tel:${(settings.phoneTel || '+6226620229715').replace(/[^0-9+()-]/g, '')}`}
                className="group cursor-pointer hover:text-green-400 transition-colors inline-flex items-center gap-3"
              >
                <Phone className="shrink-0 text-[#e8468a] group-hover:text-green-400 transition-colors" />
                <span>{settings.phoneDisplay}</span>
              </a>
              <a
                href={`mailto:${encodeURIComponent((settings.email || '').trim())}`}
                className="group cursor-pointer hover:text-green-400 transition-colors inline-flex items-center gap-3"
              >
                <Mail className="shrink-0 text-[#e9c9eb] group-hover:text-green-400 transition-colors" />
                <span>Email : {settings.email}</span>
              </a>
            </div>
          </div>
          <div className="md:pl-6 lg:pl-14 xl:pl-10">
            <h3 className="text-lg font-bold">TAUTAN TERKAIT</h3>
            <div className="mt-8 flex flex-col gap-2.5 max-w-[320px]">
              {(settings.relatedLinks || []).slice(0, MAX_RELATED_LINKS).map((item, idx) => {
                const safeItemHref = sanitizeSafeUrl(item.href, {
                  allowRelative: true,
                  allowHttp: true,
                  allowHash: true,
                  fallback: '#',
                })
                const safeLogoUrl = sanitizeSafeUrl(item.logoUrl, {
                  allowRelative: true,
                  allowHttp: true,
                  allowHash: false,
                  fallback: '',
                })
                return (
                  <a
                    key={`${item.label}-${idx}`}
                    href={safeItemHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group flex items-center gap-3 rounded-lg border border-white/10 bg-white/5 px-3 py-2.5 transition hover:border-white/25 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4ade80]"
                  >
                    {safeLogoUrl ? (
                      <span className="flex h-10 w-16 shrink-0 items-center justify-center rounded-md bg-white px-1.5 py-1">
                        <img
                          src={safeLogoUrl}
                          alt={item.label}
                          width={64}
                          height={40}
                          className="h-full w-full object-contain"
                        />
                      </span>
                    ) : (
                      <span
                        className="flex h-10 w-16 shrink-0 items-center justify-center rounded-md bg-white/10 text-slate-300"
                        aria-hidden="true"
                      >
                        <Building2 className="h-4 w-4" aria-hidden="true" />
                      </span>
                    )}
                    <span
                      className="flex-1 truncate text-sm text-slate-200 transition group-hover:text-white"
                      title={item.label}
                    >
                      {item.label}
                    </span>
                    <ArrowUpRight
                      className="h-3.5 w-3.5 shrink-0 text-slate-400 transition group-hover:text-white"
                      aria-hidden="true"
                    />
                  </a>
                )
              })}
            </div>
          </div>
          <div>
            <h3 className="text-lg font-bold">STANDAR PROTOKOL</h3>
            <a
              href="https://www.immuniweb.com/ssl/diskominfo.sukabumikota.go.id/nZuRpnLm/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-block transition-opacity hover:opacity-80"
            >
              <img src="/images/ImmuniWeb.webp" alt="ImmuniWeb Logo" className="mt-8 h-auto w-70" />
            </a>
          </div>
          <div>
            <h3 className="text-lg font-bold">MEDIA SOSIAL</h3>
            <div className="mt-8 flex gap-3.5">
              {safeFacebookUrl && (
                <a
                  href={safeFacebookUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Facebook"
                  className="flex items-center justify-center w-11 h-11 rounded-full bg-white/5 border border-white/15 text-white/80 backdrop-blur-sm transition-all duration-300 hover:bg-[#1877F2] hover:border-[#1877F2] hover:text-white hover:-translate-y-1 hover:shadow-lg hover:shadow-[#1877F2]/30 active:scale-95"
                >
                  <FacebookLogo />
                </a>
              )}
              {safeXUrl && (
                <a
                  href={safeXUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="X"
                  className="flex items-center justify-center w-11 h-11 rounded-full bg-white/5 border border-white/15 text-white/80 backdrop-blur-sm transition-all duration-300 hover:bg-black hover:border-white/30 hover:text-white hover:-translate-y-1 hover:shadow-lg hover:shadow-black/40 active:scale-95"
                >
                  <XLogo />
                </a>
              )}
              {safeInstagramUrl && (
                <a
                  href={safeInstagramUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Instagram"
                  className="flex items-center justify-center w-11 h-11 rounded-full bg-white/5 border border-white/15 text-white/80 backdrop-blur-sm transition-all duration-300 hover:bg-[#E4405F] hover:border-[#E4405F] hover:text-white hover:-translate-y-1 hover:shadow-lg hover:shadow-[#E4405F]/30 active:scale-95"
                >
                  <InstagramLogo />
                </a>
              )}
              {safeYoutubeUrl && (
                <a
                  href={safeYoutubeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Youtube"
                  className="flex items-center justify-center w-11 h-11 rounded-full bg-white/5 border border-white/15 text-white/80 backdrop-blur-sm transition-all duration-300 hover:bg-[#FF0000] hover:border-[#FF0000] hover:text-white hover:-translate-y-1 hover:shadow-lg hover:shadow-[#FF0000]/30 active:scale-95"
                >
                  <YoutubeLogo />
                </a>
              )}
            </div>
          </div>
        </div>
        <div className="mt-10 sm:mt-14 border-t border-white/15 pt-6 sm:pt-8 flex flex-col sm:flex-row items-center justify-between gap-2 sm:gap-4 text-center sm:text-left text-xs sm:text-sm text-white/70">
          <div>Copyright © {new Date().getFullYear()} {settings.copyrightText}</div>
          <div>
            Dikelola oleh{' '}
            <a
              href={safeManagedByUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-[#4ade80] hover:text-green-300 hover:underline transition-colors"
            >
              {settings.managedByLabel}
            </a>
          </div>
        </div>
      </div>
    </footer>
  )
}
