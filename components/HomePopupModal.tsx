'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { X } from 'lucide-react'
import { sanitizeSafeUrl } from '@/lib/security/sanitize'
import type { PopupSettings } from '@/lib/site-settings/types'

const STORAGE_KEY_PREFIX = 'sukabumi_home_popup_dismissed:'
const failedImageUrls = new Set<string>()

function isExternalUrl(href: string): boolean {
  if (!href || href.startsWith('/')) return false
  try {
    const parsed = new URL(href)
    if (typeof window !== 'undefined') {
      return parsed.origin !== window.location.origin
    }
    return parsed.protocol === 'http:' || parsed.protocol === 'https:'
  } catch {
    return false
  }
}

export default function HomePopupModal({
  settings,
}: {
  settings: PopupSettings
}) {
  const safeImageUrl = sanitizeSafeUrl(settings.imageUrl, {
    allowRelative: true,
    allowHttp: true,
    allowHash: false,
    fallback: '',
  })

  const safeHref = sanitizeSafeUrl(settings.href, {
    allowRelative: true,
    allowHttp: true,
    allowHash: false,
    fallback: '',
  })

  const isEligible = Boolean(settings.enabled && safeImageUrl)
  const storageKey = `${STORAGE_KEY_PREFIX}${safeImageUrl}`

  const [isOpen, setIsOpen] = useState(false)
  const [imageFailed, setImageFailed] = useState(false)
  const closeButtonRef = useRef<HTMLButtonElement | null>(null)
  const previousFocusRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    setImageFailed(false)
    if (!isEligible) {
      setIsOpen(false)
      return
    }

    try {
      const dismissed = window.sessionStorage.getItem(storageKey)
      if (dismissed === '1') {
        setIsOpen(false)
        return
      }
    } catch {
      // Ignore storage errors in restricted browser modes
    }

    if (failedImageUrls.has(safeImageUrl)) {
      setImageFailed(true)
      setIsOpen(false)
      return
    }

    let cancelled = false
    const preloadImg = new window.Image()

    preloadImg.onload = () => {
      if (cancelled) return
      if (preloadImg.naturalWidth > 0) {
        setIsOpen(true)
      } else {
        failedImageUrls.add(safeImageUrl)
        setImageFailed(true)
        setIsOpen(false)
      }
    }

    preloadImg.onerror = () => {
      if (cancelled) return
      failedImageUrls.add(safeImageUrl)
      setImageFailed(true)
      setIsOpen(false)
    }

    preloadImg.src = safeImageUrl

    if (preloadImg.complete && preloadImg.naturalWidth > 0) {
      setIsOpen(true)
    }

    return () => {
      cancelled = true
      preloadImg.onload = null
      preloadImg.onerror = null
    }
  }, [isEligible, safeImageUrl, storageKey])

  const handleClose = useCallback(() => {
    setIsOpen(false)
    if (safeImageUrl) {
      try {
        window.sessionStorage.setItem(storageKey, '1')
      } catch {
        // Ignore storage errors in restricted browser modes
      }
    }
  }, [safeImageUrl, storageKey])

  useEffect(() => {
    if (!isOpen) return

    previousFocusRef.current = document.activeElement as HTMLElement | null
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    closeButtonRef.current?.focus()

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleClose()
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      document.body.style.overflow = prevOverflow
      previousFocusRef.current?.focus?.()
    }
  }, [isOpen, handleClose])

  if (!isEligible || !isOpen || imageFailed) {
    return null
  }

  const altText = 'Informasi Pemerintah Kota Sukabumi'
  const external = isExternalUrl(safeHref)

  const imageElement = (
    <img
      src={safeImageUrl}
      alt={altText}
      width={1200}
      height={800}
      onError={() => {
        setImageFailed(true)
        setIsOpen(false)
      }}
      className="block max-h-[69dvh] sm:max-h-[74dvh] max-w-full w-auto h-auto rounded-xl object-contain"
    />
  )

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={altText}
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose()
      }}
      className="fixed inset-0 z-[80] flex items-center justify-center overflow-y-auto bg-slate-950/65 backdrop-blur-[2px] p-5 sm:p-6"
    >
      <div className="relative w-fit min-w-[min(214px,100%)] max-w-[min(82vw,678px)] rounded-2xl bg-white p-2 sm:p-3 shadow-2xl motion-safe:animate-[fade-in-up_0.2s_ease-out]">
        <button
          ref={closeButtonRef}
          type="button"
          onClick={handleClose}
          aria-label="Tutup pop-up"
          className="absolute -top-3 -right-3 z-10 grid h-11 w-11 place-items-center rounded-full bg-[#172135] text-white shadow-lg ring-2 ring-white transition-colors hover:bg-[#0f7a36] active:scale-95 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#159447] focus-visible:ring-offset-2"
        >
          <X size={20} strokeWidth={2.5} aria-hidden="true" />
        </button>

        {safeHref ? (
          external ? (
            <a
              href={safeHref}
              target="_blank"
              rel="noopener noreferrer"
              onClick={handleClose}
              aria-label={altText}
              className="block overflow-hidden rounded-xl bg-slate-50 transition-opacity hover:opacity-95 active:opacity-90 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#159447] focus-visible:ring-offset-2"
            >
              {imageElement}
            </a>
          ) : (
            <Link
              href={safeHref}
              onClick={handleClose}
              aria-label={altText}
              className="block overflow-hidden rounded-xl bg-slate-50 transition-opacity hover:opacity-95 active:opacity-90 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#159447] focus-visible:ring-offset-2"
            >
              {imageElement}
            </Link>
          )
        ) : (
          <div className="overflow-hidden rounded-xl bg-slate-50">
            {imageElement}
          </div>
        )}
      </div>
    </div>
  )
}
