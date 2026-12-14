'use client'

import { Pause, Play, Square, Volume2 } from 'lucide-react'
import { useTts } from './TtsProvider'
import { htmlToPlainText } from '@/lib/tts/speechEngine'

interface ArticleTtsButtonProps {
  title: string
  htmlContent: string
  label?: string
}

export default function ArticleTtsButton({
  title,
  htmlContent,
  label = 'Dengarkan Artikel',
}: ArticleTtsButtonProps) {
  const {
    isSupported,
    isSpeaking,
    isPaused,
    activeSource,
    speakArticle,
    pause,
    resume,
    stop,
  } = useTts()

  if (!isSupported) return null

  const isArticlePlaying = activeSource === 'article' && (isSpeaking || isPaused)

  const handlePlay = () => {
    const bodyText = htmlToPlainText(htmlContent)
    const fullText = bodyText ? `${title}. ${bodyText}` : title
    speakArticle(fullText)
  }

  return (
    <div
      data-tts-ignore={isArticlePlaying ? 'true' : undefined}
      className="flex flex-wrap items-center gap-2"
    >
      {!isArticlePlaying ? (
        <button
          type="button"
          onClick={handlePlay}
          data-tts={label}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#159447] bg-[#159447]/10 px-4 py-2 text-sm font-semibold text-[#0f7a36] transition-colors hover:bg-[#159447] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#159447]"
        >
          <Volume2 size={18} aria-hidden="true" />
          <span>{label}</span>
        </button>
      ) : (
        <>
          <button
            type="button"
            onClick={isPaused ? resume : pause}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#159447] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#0f7a36] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#159447]"
          >
            {isPaused ? (
              <>
                <Play size={16} fill="currentColor" aria-hidden="true" />
                <span>Lanjutkan</span>
              </>
            ) : (
              <>
                <Pause size={16} fill="currentColor" aria-hidden="true" />
                <span>Jeda</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={stop}
            aria-label="Hentikan pembacaan artikel"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-[#1d293d] transition-colors hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#159447]"
          >
            <Square size={15} fill="currentColor" aria-hidden="true" />
            <span>Berhenti</span>
          </button>
        </>
      )}
    </div>
  )
}
