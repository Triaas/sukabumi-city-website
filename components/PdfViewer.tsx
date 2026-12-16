'use client'

import { useEffect, useRef, useState } from 'react'
import { ExternalLink, Loader2, ZoomIn, ZoomOut, RotateCcw, AlertCircle } from 'lucide-react'
import type { PDFDocumentLoadingTask, PDFDocumentProxy } from 'pdfjs-dist'

interface PdfViewerProps {
  url: string | null
  title?: string
  className?: string
}

export default function PdfViewer({ url, title, className = '' }: PdfViewerProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const pagesRef = useRef<HTMLDivElement>(null)
  const pdfDocRef = useRef<PDFDocumentProxy | null>(null)
  const loadingTaskRef = useRef<PDFDocumentLoadingTask | null>(null)

  const [numPages, setNumPages] = useState(0)
  const [scale, setScale] = useState(1)
  const [containerWidth, setContainerWidth] = useState(0)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [reloadNonce, setReloadNonce] = useState(0)

  useEffect(() => {
    const el = containerRef.current
    if (!el) return

    const updateWidth = () => {
      const nextWidth = Math.floor(el.clientWidth)
      if (nextWidth > 0) {
        setContainerWidth((prev) => (Math.abs(prev - nextWidth) > 4 ? nextWidth : prev))
      }
    }

    updateWidth()
    const observer = new ResizeObserver(updateWidth)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    let cancelled = false

    const disposeCurrent = async () => {
      if (loadingTaskRef.current) {
        await loadingTaskRef.current.destroy().catch(() => {})
        loadingTaskRef.current = null
      }
      if (pdfDocRef.current) {
        await pdfDocRef.current.cleanup().catch(() => {})
        pdfDocRef.current = null
      }
    }

    const loadPdf = async () => {
      if (!url) {
        setNumPages(0)
        setError(null)
        setIsLoading(false)
        await disposeCurrent()
        return
      }

      setIsLoading(true)
      setError(null)
      setNumPages(0)
      setScale(1)

      await disposeCurrent()

      try {
        const pdfjsLib = await import('pdfjs-dist')
        pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs'

        const loadingTask = pdfjsLib.getDocument({
          url,
          withCredentials: false,
        })
        loadingTaskRef.current = loadingTask

        const pdf = await loadingTask.promise
        if (cancelled) {
          await loadingTask.destroy().catch(() => {})
          return
        }

        pdfDocRef.current = pdf
        setNumPages(pdf.numPages)
        setIsLoading(false)
      } catch (err) {
        if (cancelled) return
        console.error('Gagal memuat pratinjau PDF:', err)
        setError('Pratinjau PDF tidak dapat dimuat. Silakan coba lagi atau buka di tab baru.')
        setIsLoading(false)
      }
    }

    loadPdf()

    return () => {
      cancelled = true
    }
  }, [url, reloadNonce])

  useEffect(() => {
    return () => {
      if (loadingTaskRef.current) {
        loadingTaskRef.current.destroy().catch(() => {})
        loadingTaskRef.current = null
      }
      if (pdfDocRef.current) {
        pdfDocRef.current.cleanup().catch(() => {})
        pdfDocRef.current = null
      }
    }
  }, [])

  useEffect(() => {
    const pdf = pdfDocRef.current
    const host = pagesRef.current
    if (!pdf || !host || numPages === 0 || containerWidth === 0) return

    let cancelled = false
    const renderTasks: Array<{ cancel: () => void }> = []

    const renderAllPages = async () => {
      host.innerHTML = ''
      const horizontalPadding = 24
      const targetWidth = Math.max(200, containerWidth - horizontalPadding)
      const dpr = Math.min(window.devicePixelRatio || 1, 2)

      try {
        for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
          if (cancelled || pdfDocRef.current !== pdf) return

          const page = await pdf.getPage(pageNum)
          if (cancelled || pdfDocRef.current !== pdf) return

          const baseViewport = page.getViewport({ scale: 1 })
          const fitScale = targetWidth / baseViewport.width
          const cssViewport = page.getViewport({ scale: fitScale * scale })
          const renderViewport = page.getViewport({ scale: fitScale * scale * dpr })

          const pageWrapper = document.createElement('div')
          pageWrapper.className =
            'relative bg-white shadow-sm rounded-md overflow-hidden border border-slate-200/80 shrink-0'
          pageWrapper.style.width = `${Math.floor(cssViewport.width)}px`
          pageWrapper.style.height = `${Math.floor(cssViewport.height)}px`

          const canvas = document.createElement('canvas')
          canvas.width = Math.floor(renderViewport.width)
          canvas.height = Math.floor(renderViewport.height)
          canvas.style.width = `${Math.floor(cssViewport.width)}px`
          canvas.style.height = `${Math.floor(cssViewport.height)}px`
          canvas.className = 'block'

          pageWrapper.appendChild(canvas)
          host.appendChild(pageWrapper)

          const context = canvas.getContext('2d')
          if (!context) continue

          const renderTask = page.render({
            canvas,
            canvasContext: context,
            viewport: renderViewport,
          })
          renderTasks.push(renderTask)

          await renderTask.promise
        }
      } catch (err: unknown) {
        if (cancelled || pdfDocRef.current !== pdf) return
        if (
          err &&
          typeof err === 'object' &&
          (('name' in err && (err as { name?: string }).name === 'RenderingCancelledException') ||
            ('message' in err &&
              typeof (err as { message?: unknown }).message === 'string' &&
              (err as { message: string }).message.includes('Transport destroyed')))
        ) {
          return
        }
        console.error('Gagal merender halaman PDF:', err)
      }
    }

    renderAllPages()

    return () => {
      cancelled = true
      renderTasks.forEach((task) => {
        try {
          task.cancel()
        } catch {
          // ignore
        }
      })
    }
  }, [numPages, containerWidth, scale])

  if (!url) {
    return (
      <div
        className={`flex flex-col items-center justify-center h-full min-h-[260px] bg-slate-50 text-slate-500 text-sm p-6 text-center ${className}`}
      >
        Dokumen PDF belum tersedia.
      </div>
    )
  }

  return (
    <div className={`flex flex-col h-full min-h-0 bg-slate-100 ${className}`}>
      {/* Toolbar */}
      <div className="flex items-center justify-between gap-2 px-3 py-2 bg-slate-800 text-slate-100 shrink-0">
        <span className="text-xs font-medium text-slate-300 truncate">
          {numPages > 0 ? `${numPages} Halaman` : title || 'Pratinjau Dokumen'}
        </span>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setScale((s) => Math.max(0.75, Number((s - 0.25).toFixed(2))))}
            disabled={scale <= 0.75 || isLoading || !!error}
            aria-label="Perkecil tampilan PDF"
            className="grid size-8 place-items-center rounded-md text-slate-200 hover:bg-white/10 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
          >
            <ZoomOut size={15} aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setScale(1)}
            disabled={scale === 1 || isLoading || !!error}
            aria-label="Reset ukuran tampilan PDF"
            className="px-2 h-8 rounded-md text-xs font-medium text-slate-200 hover:bg-white/10 disabled:opacity-60 cursor-pointer transition-colors"
          >
            {Math.round(scale * 100)}%
          </button>
          <button
            type="button"
            onClick={() => setScale((s) => Math.min(2, Number((s + 0.25).toFixed(2))))}
            disabled={scale >= 2 || isLoading || !!error}
            aria-label="Perbesar tampilan PDF"
            className="grid size-8 place-items-center rounded-md text-slate-200 hover:bg-white/10 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
          >
            <ZoomIn size={15} aria-hidden="true" />
          </button>
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Buka PDF di tab baru"
            title="Buka di tab baru"
            className="grid size-8 place-items-center rounded-md text-slate-200 hover:bg-white/10 cursor-pointer transition-colors ml-1"
          >
            <ExternalLink size={15} aria-hidden="true" />
          </a>
        </div>
      </div>

      {/* Scrollable PDF canvas area */}
      <div
        ref={containerRef}
        className="flex-1 min-h-0 overflow-auto overscroll-contain touch-pan-x touch-pan-y p-3"
        style={{ WebkitOverflowScrolling: 'touch' }}
      >
        {isLoading && (
          <div className="flex flex-col items-center justify-center h-full min-h-[220px] gap-2.5 text-slate-500">
            <Loader2 size={24} className="animate-spin text-[#159447]" aria-hidden="true" />
            <span className="text-xs font-medium">Memuat dokumen PDF...</span>
          </div>
        )}

        {error && !isLoading && (
          <div className="flex flex-col items-center justify-center h-full min-h-[220px] gap-3 text-center px-4">
            <AlertCircle size={28} className="text-red-500" aria-hidden="true" />
            <p className="text-xs text-slate-600 max-w-xs leading-relaxed">{error}</p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setReloadNonce((n) => n + 1)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <RotateCcw size={14} aria-hidden="true" />
                Coba Lagi
              </button>
              <a
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#159447] text-xs font-semibold text-white hover:bg-[#0f7a36] cursor-pointer"
              >
                <ExternalLink size={14} aria-hidden="true" />
                Buka PDF
              </a>
            </div>
          </div>
        )}

        <div
          ref={pagesRef}
          className={`flex flex-col items-center gap-3 ${isLoading || error ? 'hidden' : ''}`}
        />
      </div>
    </div>
  )
}
