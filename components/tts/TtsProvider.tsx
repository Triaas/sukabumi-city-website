'use client'

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { usePathname } from 'next/navigation'
import {
  getBestIndonesianVoiceInfo,
  isSpeechSupported,
  normalizeTtsText,
  pauseSpeaking,
  resumeSpeaking,
  speakText,
  stopSpeaking,
  subscribeVoicesChanged,
  type TtsRate,
} from '@/lib/tts/speechEngine'

const PREFS_STORAGE_KEY = 'sukabumi_tts_prefs'
const ENABLED_STORAGE_KEY = 'sukabumi_tts_enabled'
const HOVER_DEBOUNCE_MS = 300
const MAX_HOVER_TEXT_LENGTH = 220
const HIGHLIGHT_CLASS = 'tts-speaking-highlight'
const READABLE_SELECTOR = 'a, button, h1, h2, h3, [data-tts], [role="button"]'

export type TtsSource = 'hover' | 'article' | null

interface TtsContextValue {
  isSupported: boolean
  isEnabled: boolean
  hoverEnabled: boolean
  rate: TtsRate
  isSpeaking: boolean
  isPaused: boolean
  activeSource: TtsSource
  activeVoiceName: string | null
  toggleEnabled: () => void
  setHoverEnabled: (enabled: boolean) => void
  setRate: (rate: TtsRate) => void
  speak: (text: string, options?: { element?: HTMLElement | null; source?: TtsSource }) => void
  speakArticle: (text: string) => void
  pause: () => void
  resume: () => void
  stop: () => void
}

const TtsContext = createContext<TtsContextValue | null>(null)

function findReadableElement(target: EventTarget | null): HTMLElement | null {
  if (!(target instanceof Element)) return null
  if (target.closest('[data-tts-ignore]')) return null

  const candidate = target.closest('[data-tts]') ?? target.closest(READABLE_SELECTOR)
  if (!(candidate instanceof HTMLElement)) return null
  if (candidate.closest('[data-tts-ignore]')) return null

  return candidate
}

function extractReadableText(el: HTMLElement): string {
  const customText = el.getAttribute('data-tts')
  if (customText) return normalizeTtsText(customText)

  const ariaLabel = el.getAttribute('aria-label')
  if (ariaLabel) return normalizeTtsText(ariaLabel)

  const rawText = normalizeTtsText(el.innerText || el.textContent || '')
  if (!rawText) return ''
  if (rawText.length > MAX_HOVER_TEXT_LENGTH) {
    return `${rawText.slice(0, MAX_HOVER_TEXT_LENGTH).trim()}...`
  }

  return rawText
}

export function TtsProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const [isSupported, setIsSupported] = useState(false)
  const [isEnabled, setIsEnabled] = useState(false)
  const [hoverEnabled, setHoverEnabledState] = useState(true)
  const [rate, setRateState] = useState<TtsRate>(1)
  const [isSpeaking, setIsSpeaking] = useState(false)
  const [isPaused, setIsPaused] = useState(false)
  const [activeSource, setActiveSource] = useState<TtsSource>(null)
  const [activeVoiceName, setActiveVoiceName] = useState<string | null>(null)

  const highlightedElRef = useRef<HTMLElement | null>(null)
  const hoverTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const hoveredElRef = useRef<HTMLElement | null>(null)

  const clearHighlight = useCallback(() => {
    if (highlightedElRef.current) {
      highlightedElRef.current.classList.remove(HIGHLIGHT_CLASS)
      highlightedElRef.current = null
    }
  }, [])

  const applyHighlight = useCallback(
    (el: HTMLElement | null | undefined) => {
      clearHighlight()
      if (el && el.isConnected) {
        el.classList.add(HIGHLIGHT_CLASS)
        highlightedElRef.current = el
      }
    },
    [clearHighlight]
  )

  const clearHoverTimer = useCallback(() => {
    if (hoverTimerRef.current) {
      clearTimeout(hoverTimerRef.current)
      hoverTimerRef.current = null
    }
  }, [])

  const stop = useCallback(() => {
    clearHoverTimer()
    stopSpeaking()
    clearHighlight()
    setIsSpeaking(false)
    setIsPaused(false)
    setActiveSource(null)
  }, [clearHighlight, clearHoverTimer])

  const speak = useCallback(
    (
      text: string,
      options?: { element?: HTMLElement | null; source?: TtsSource; overrideRate?: TtsRate }
    ) => {
      if (!isSupported) return
      const cleaned = normalizeTtsText(text)
      if (!cleaned) return

      const source = options?.source ?? 'hover'
      applyHighlight(options?.element ?? null)
      setActiveSource(source)
      setIsPaused(false)

      speakText(cleaned, {
        rate: options?.overrideRate ?? rate,
        onStart: () => {
          setIsSpeaking(true)
          setIsPaused(false)
        },
        onEnd: () => {
          clearHighlight()
          setIsSpeaking(false)
          setIsPaused(false)
          setActiveSource(null)
        },
        onError: () => {
          clearHighlight()
          setIsSpeaking(false)
          setIsPaused(false)
          setActiveSource(null)
        },
      })
    },
    [applyHighlight, clearHighlight, isSupported, rate]
  )

  const speakArticle = useCallback(
    (text: string) => {
      speak(text, { element: null, source: 'article' })
    },
    [speak]
  )

  const pause = useCallback(() => {
    if (!isSupported || !isSpeaking) return
    pauseSpeaking()
    setIsPaused(true)
  }, [isSpeaking, isSupported])

  const resume = useCallback(() => {
    if (!isSupported || !isPaused) return
    resumeSpeaking()
    setIsPaused(false)
  }, [isPaused, isSupported])

  const savePrefs = useCallback((nextRate: TtsRate, nextHoverEnabled: boolean) => {
    try {
      window.localStorage.setItem(
        PREFS_STORAGE_KEY,
        JSON.stringify({ rate: nextRate, hoverEnabled: nextHoverEnabled })
      )
    } catch {
      // Ignore storage failures in private browsing modes.
    }
  }, [])

  const setRate = useCallback(
    (nextRate: TtsRate) => {
      setRateState(nextRate)
      savePrefs(nextRate, hoverEnabled)
    },
    [hoverEnabled, savePrefs]
  )

  const setHoverEnabled = useCallback(
    (enabled: boolean) => {
      setHoverEnabledState(enabled)
      savePrefs(rate, enabled)
      if (!enabled) {
        clearHoverTimer()
      }
    },
    [clearHoverTimer, rate, savePrefs]
  )

  const toggleEnabled = useCallback(() => {
    if (!isSupported) return

    setIsEnabled((prev) => {
      const next = !prev
      try {
        window.sessionStorage.setItem(ENABLED_STORAGE_KEY, String(next))
      } catch {
        // Ignore storage failures in private browsing modes.
      }
      if (next) {
        speak('Mode suara aktif', { element: null, source: null })
      } else {
        stop()
      }
      return next
    })
  }, [isSupported, speak, stop])

  useEffect(() => {
    const supported = isSpeechSupported()
    setIsSupported(supported)
    if (!supported) return

    try {
      const raw = window.localStorage.getItem(PREFS_STORAGE_KEY)
      if (raw) {
        const parsed = JSON.parse(raw) as { rate?: number; hoverEnabled?: boolean }
        if (parsed.rate === 0.85 || parsed.rate === 1 || parsed.rate === 1.25) {
          setRateState(parsed.rate)
        }
        if (typeof parsed.hoverEnabled === 'boolean') {
          setHoverEnabledState(parsed.hoverEnabled)
        }
      }
      if (window.sessionStorage.getItem(ENABLED_STORAGE_KEY) === 'true') {
        setIsEnabled(true)
      }
    } catch {
      // Ignore malformed stored preferences.
    }

    const info = getBestIndonesianVoiceInfo()
    if (info) {
      setActiveVoiceName(info.name)
    }

    const unsubscribe = subscribeVoicesChanged((voice) => {
      setActiveVoiceName(voice?.name ?? null)
    })

    return () => {
      unsubscribe()
      stopSpeaking()
    }
  }, [])

  useEffect(() => {
    stop()
  }, [pathname, stop])

  useEffect(() => {
    if (!isSupported || !isEnabled) {
      clearHoverTimer()
      hoveredElRef.current = null
      return
    }

    const handlePointerOver = (e: PointerEvent) => {
      if (!hoverEnabled || e.pointerType !== 'mouse') return

      const el = findReadableElement(e.target)
      if (!el) {
        hoveredElRef.current = null
        clearHoverTimer()
        return
      }

      if (hoveredElRef.current === el) return

      hoveredElRef.current = el
      clearHoverTimer()

      const text = extractReadableText(el)
      if (!text) return

      hoverTimerRef.current = setTimeout(() => {
        speak(text, { element: el, source: 'hover' })
      }, HOVER_DEBOUNCE_MS)
    }

    const handlePointerOut = (e: PointerEvent) => {
      if (!hoveredElRef.current) return
      const nextTarget = e.relatedTarget
      if (nextTarget instanceof Node && hoveredElRef.current.contains(nextTarget)) {
        return
      }
      if (
        nextTarget === null &&
        e.target instanceof HTMLIFrameElement &&
        hoveredElRef.current.contains(e.target)
      ) {
        const rect = e.target.getBoundingClientRect()
        const isInsideIframe =
          e.clientX >= rect.left &&
          e.clientX <= rect.right &&
          e.clientY >= rect.top &&
          e.clientY <= rect.bottom
        if (isInsideIframe) {
          return
        }
      }
      hoveredElRef.current = null
      clearHoverTimer()
    }

    const handleFocusIn = (e: FocusEvent) => {
      const el = findReadableElement(e.target)
      if (!el) return

      const text = extractReadableText(el)
      if (!text) return

      clearHoverTimer()
      speak(text, { element: el, source: 'hover' })
    }

    document.addEventListener('pointerover', handlePointerOver, { passive: true })
    document.addEventListener('pointerout', handlePointerOut, { passive: true })
    document.addEventListener('focusin', handleFocusIn, { passive: true })

    return () => {
      clearHoverTimer()
      hoveredElRef.current = null
      document.removeEventListener('pointerover', handlePointerOver)
      document.removeEventListener('pointerout', handlePointerOut)
      document.removeEventListener('focusin', handleFocusIn)
    }
  }, [clearHoverTimer, hoverEnabled, isEnabled, isSupported, speak])

  const value = useMemo<TtsContextValue>(
    () => ({
      isSupported,
      isEnabled,
      hoverEnabled,
      rate,
      isSpeaking,
      isPaused,
      activeSource,
      activeVoiceName,
      toggleEnabled,
      setHoverEnabled,
      setRate,
      speak,
      speakArticle,
      pause,
      resume,
      stop,
    }),
    [
      activeSource,
      activeVoiceName,
      hoverEnabled,
      isEnabled,
      isPaused,
      isSpeaking,
      isSupported,
      pause,
      rate,
      resume,
      setHoverEnabled,
      setRate,
      speak,
      speakArticle,
      stop,
      toggleEnabled,
    ]
  )

  return <TtsContext.Provider value={value}>{children}</TtsContext.Provider>
}

export function useTts(): TtsContextValue {
  const ctx = useContext(TtsContext)
  if (!ctx) {
    throw new Error('useTts must be used within a TtsProvider')
  }
  return ctx
}
