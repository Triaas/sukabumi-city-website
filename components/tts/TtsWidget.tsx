'use client'

import { useEffect, useRef, useState } from 'react'
import { Square, Volume2, VolumeX, X } from 'lucide-react'
import { useTts } from './TtsProvider'
import type { TtsRate } from '@/lib/tts/speechEngine'

const RATE_OPTIONS: Array<{ value: TtsRate; label: string }> = [
  { value: 0.85, label: 'Lambat' },
  { value: 1, label: 'Normal' },
  { value: 1.25, label: 'Cepat' },
]

export default function TtsWidget() {
  const {
    isSupported,
    isEnabled,
    hoverEnabled,
    rate,
    isSpeaking,
    isPaused,
    activeVoiceName,
    toggleEnabled,
    setHoverEnabled,
    setRate,
    stop,
  } = useTts()

  const [isOpen, setIsOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!isOpen) return

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false)
        triggerRef.current?.focus()
      }
    }

    const handlePointerDown = (e: PointerEvent) => {
      if (
        containerRef.current &&
        e.target instanceof Node &&
        !containerRef.current.contains(e.target)
      ) {
        setIsOpen(false)
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    document.addEventListener('pointerdown', handlePointerDown)

    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      document.removeEventListener('pointerdown', handlePointerDown)
    }
  }, [isOpen])

  return (
    <div
      ref={containerRef}
      data-tts-ignore="true"
      className="fixed bottom-6 left-6 z-40"
    >
      {isOpen && (
        <div
          id="tts-control-panel"
          role="dialog"
          aria-label="Pengaturan Pembaca Suara"
          className="absolute bottom-16 left-0 w-72 max-w-[calc(100vw-3rem)] rounded-2xl border border-slate-200 bg-white p-4 text-[#1d293d] shadow-xl"
        >
          <div className="mb-3 flex items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
            <div className="flex items-center gap-2">
              <Volume2
                size={18}
                className={isEnabled ? 'text-[#159447]' : 'text-[#1b293c]'}
                aria-hidden="true"
              />
              <h2 className="text-sm font-bold text-[#1d293d]">Pembaca Suara</h2>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="Tutup panel pembaca suara"
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-slate-100 hover:text-[#1d293d] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#159447]"
            >
              <X size={18} aria-hidden="true" />
            </button>
          </div>

          {!isSupported ? (
            <p className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs leading-relaxed text-slate-700">
              Maaf, browser yang Anda gunakan belum mendukung fitur pembaca suara bawaan.
            </p>
          ) : (
            <div className="space-y-3">
              {/* Primary switch */}
              <button
                type="button"
                role="switch"
                aria-checked={isEnabled}
                onClick={toggleEnabled}
                className={`flex min-h-[44px] w-full items-center justify-between gap-3 rounded-xl border px-3 py-2 text-left text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#159447] ${
                  isEnabled
                    ? 'border-[#159447] bg-[#159447]/10 text-[#1d293d]'
                    : 'border-slate-200 bg-slate-50 text-[#1d293d] hover:bg-slate-100'
                }`}
              >
                <span>Mode Suara</span>
                <span
                  aria-hidden="true"
                  className={`inline-flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition-colors ${
                    isEnabled ? 'bg-[#159447]' : 'bg-slate-400'
                  }`}
                >
                  <span
                    className={`h-5 w-5 rounded-full bg-white shadow-xs transition-transform ${
                      isEnabled ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </span>
              </button>

              {/* Hover toggle */}
              <button
                type="button"
                role="switch"
                aria-checked={hoverEnabled}
                disabled={!isEnabled}
                onClick={() => setHoverEnabled(!hoverEnabled)}
                className={`flex min-h-[44px] w-full items-center justify-between gap-3 rounded-xl border px-3 py-2 text-left text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#159447] ${
                  !isEnabled
                    ? 'cursor-not-allowed border-slate-100 bg-slate-50 text-slate-400'
                    : 'border-slate-200 bg-white text-[#1d293d] hover:bg-slate-50'
                }`}
              >
                <span>Baca saat kursor diarahkan</span>
                <span
                  aria-hidden="true"
                  className={`inline-flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-colors ${
                    !isEnabled
                      ? 'bg-slate-200'
                      : hoverEnabled
                        ? 'bg-[#159447]'
                        : 'bg-slate-400'
                  }`}
                >
                  <span
                    className={`h-4 w-4 rounded-full bg-white shadow-xs transition-transform ${
                      hoverEnabled && isEnabled ? 'translate-x-4' : 'translate-x-0'
                    }`}
                  />
                </span>
              </button>

              {/* Rate selector */}
              <div>
                <p className="mb-1.5 text-xs font-semibold text-slate-700">
                  Kecepatan Bicara
                </p>
                <div className="grid grid-cols-3 gap-1.5">
                  {RATE_OPTIONS.map((option) => {
                    const isSelected = rate === option.value
                    return (
                      <button
                        key={option.value}
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() => setRate(option.value)}
                        className={`min-h-[44px] rounded-lg border px-2 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#159447] ${
                          isSelected
                            ? 'border-[#159447] bg-[#159447] text-white'
                            : 'border-slate-200 bg-white text-[#1d293d] hover:bg-slate-50'
                        }`}
                      >
                        {option.label}
                      </button>
                    )
                  })}
                </div>
              </div>

              {(isSpeaking || isPaused) && (
                <button
                  type="button"
                  onClick={stop}
                  className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#1b293c] px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#131e2c] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#159447]"
                >
                  <Square size={14} fill="currentColor" aria-hidden="true" />
                  <span>Hentikan Suara</span>
                </button>
              )}

              <p className="border-t border-slate-100 pt-2 text-[11px] leading-snug text-slate-600">
                Suara: {activeVoiceName || 'Default Bahasa Indonesia'}
              </p>
            </div>
          )}
        </div>
      )}

      <button
        ref={triggerRef}
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-label={
          isEnabled
            ? 'Pengaturan Pembaca Suara (Aktif)'
            : 'Pengaturan Pembaca Suara (Nonaktif)'
        }
        aria-expanded={isOpen}
        aria-controls="tts-control-panel"
        className={`relative grid size-[52px] place-items-center rounded-full text-white shadow-lg transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f9c74f] ${
          isEnabled
            ? 'bg-[#159447] hover:bg-[#0f7a36]'
            : 'bg-[#1b293c] hover:bg-[#24364f]'
        }`}
      >
        {isEnabled ? (
          <Volume2 size={22} aria-hidden="true" />
        ) : (
          <VolumeX size={22} aria-hidden="true" />
        )}
        {isSpeaking && (
          <span
            aria-hidden="true"
            className="absolute top-1.5 right-1.5 h-2.5 w-2.5 rounded-full border border-white bg-[#f9c74f]"
          />
        )}
      </button>
    </div>
  )
}
