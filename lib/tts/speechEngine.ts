export type TtsRate = 0.85 | 1 | 1.25

export type TtsVoiceInfo = {
  name: string
  lang: string
} | null

export type SpeakOptions = {
  rate?: TtsRate
  onStart?: () => void
  onEnd?: () => void
  onError?: () => void
}

const PAUSE_SEPARATOR = '||'
const SEGMENT_PAUSE_MS = 200

let activeGeneration = 0
let activePauseTimer: ReturnType<typeof setTimeout> | null = null

function clearPauseTimer(): void {
  if (activePauseTimer) {
    clearTimeout(activePauseTimer)
    activePauseTimer = null
  }
}

export function isSpeechSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof window.SpeechSynthesisUtterance !== 'undefined'
  )
}

export function pickBestIndonesianVoice(): SpeechSynthesisVoice | null {
  if (!isSpeechSupported()) return null

  const voices = window.speechSynthesis.getVoices()
  if (!voices.length) return null

  const byMicrosoftNatural = voices.find((voice) =>
    /microsoft.*(gadis|ardi)/i.test(voice.name)
  )
  if (byMicrosoftNatural) return byMicrosoftNatural

  const byGoogleIndonesian = voices.find((voice) =>
    /google.*bahasa indonesia/i.test(voice.name)
  )
  if (byGoogleIndonesian) return byGoogleIndonesian

  const byDamayanti = voices.find((voice) => /damayanti/i.test(voice.name))
  if (byDamayanti) return byDamayanti

  const byIdLang = voices.find((voice) =>
    voice.lang.toLowerCase().startsWith('id')
  )
  return byIdLang ?? null
}

export function getBestIndonesianVoiceInfo(): TtsVoiceInfo {
  const voice = pickBestIndonesianVoice()
  if (!voice) return null
  return { name: voice.name, lang: voice.lang }
}

export function subscribeVoicesChanged(
  cb: (voice: SpeechSynthesisVoice | null) => void
): () => void {
  if (!isSpeechSupported()) return () => {}

  const synth = window.speechSynthesis
  const handleChange = () => {
    cb(pickBestIndonesianVoice())
  }

  handleChange()
  synth.addEventListener('voiceschanged', handleChange)

  return () => {
    synth.removeEventListener('voiceschanged', handleChange)
  }
}

export function normalizeTtsText(raw: string): string {
  if (raw.includes(PAUSE_SEPARATOR)) {
    return raw
      .split(PAUSE_SEPARATOR)
      .map((part) => normalizeTtsText(part))
      .filter(Boolean)
      .join(` ${PAUSE_SEPARATOR} `)
  }

  return raw
    .replace(/https?:\/\/\S+/gi, '')
    .replace(/\bKOMDIGI\b/g, 'Komdigi')
    .replace(/[•·|]+/g, ', ')
    .replace(/([.!?,:;]){2,}/g, '$1')
    .replace(/\s+/g, ' ')
    .trim()
}

export function htmlToPlainText(html: string): string {
  if (!html) return ''

  if (typeof window === 'undefined' || typeof DOMParser === 'undefined') {
    return normalizeTtsText(
      html
        .replace(/<\/(p|h1|h2|h3|h4|h5|h6|li|blockquote|tr|div)>/gi, '. ')
        .replace(/<br\s*\/?>/gi, '. ')
        .replace(/<[^>]+>/g, ' ')
    )
  }

  const normalizedHtml = html
    .replace(/<\/(p|h1|h2|h3|h4|h5|h6|li|blockquote|tr|div)>/gi, '$&. ')
    .replace(/<br\s*\/?>/gi, '. ')

  const doc = new DOMParser().parseFromString(normalizedHtml, 'text/html')
  return normalizeTtsText(doc.body.textContent ?? '')
}

export function splitTextToChunks(text: string, maxLen = 180): string[] {
  const cleaned = normalizeTtsText(text)
  if (!cleaned) return []
  if (cleaned.length <= maxLen) return [cleaned]

  const sentences = cleaned
    .split(/(?<=[.!?])\s+|\n+/)
    .map((part) => part.trim())
    .filter(Boolean)

  const chunks: string[] = []
  let buffer = ''

  const pushOversizedSentence = (sentence: string) => {
    const words = sentence.split(/\s+/)
    let line = ''

    for (const word of words) {
      const candidate = line ? `${line} ${word}` : word
      if (candidate.length <= maxLen) {
        line = candidate
      } else {
        if (line) chunks.push(line)
        if (word.length > maxLen) {
          for (let i = 0; i < word.length; i += maxLen) {
            chunks.push(word.slice(i, i + maxLen))
          }
          line = ''
        } else {
          line = word
        }
      }
    }

    if (line) chunks.push(line)
  }

  for (const sentence of sentences) {
    if (sentence.length > maxLen) {
      if (buffer) {
        chunks.push(buffer)
        buffer = ''
      }
      pushOversizedSentence(sentence)
      continue
    }

    const combined = buffer ? `${buffer} ${sentence}` : sentence
    if (combined.length <= maxLen) {
      buffer = combined
    } else {
      if (buffer) chunks.push(buffer)
      buffer = sentence
    }
  }

  if (buffer) chunks.push(buffer)

  return chunks
}

export function stopSpeaking(): void {
  activeGeneration += 1
  clearPauseTimer()
  if (!isSpeechSupported()) return
  window.speechSynthesis.cancel()
}

export function pauseSpeaking(): void {
  if (!isSpeechSupported()) return
  const synth = window.speechSynthesis
  if (synth.speaking && !synth.paused) {
    synth.pause()
  }
}

export function resumeSpeaking(): void {
  if (!isSpeechSupported()) return
  const synth = window.speechSynthesis
  if (synth.paused) {
    synth.resume()
  }
}

type SpeechChunk = {
  text: string
  pauseAfterMs: number
}

function buildSpeechQueue(rawText: string): SpeechChunk[] {
  const segments = rawText
    .split(PAUSE_SEPARATOR)
    .map((segment) => segment.trim())
    .filter(Boolean)

  const queue: SpeechChunk[] = []
  segments.forEach((segment, segmentIndex) => {
    const parts = splitTextToChunks(segment)
    parts.forEach((part, partIndex) => {
      const isLastPartOfSegment = partIndex === parts.length - 1
      const hasNextSegment = segmentIndex < segments.length - 1
      queue.push({
        text: part,
        pauseAfterMs: isLastPartOfSegment && hasNextSegment ? SEGMENT_PAUSE_MS : 0,
      })
    })
  })

  return queue
}

export function speakText(rawText: string, options: SpeakOptions = {}): void {
  if (!isSpeechSupported()) {
    options.onError?.()
    return
  }

  const chunks = buildSpeechQueue(rawText)
  if (chunks.length === 0) {
    options.onEnd?.()
    return
  }

  const synth = window.speechSynthesis
  clearPauseTimer()
  synth.cancel()

  const generation = ++activeGeneration
  const voice = pickBestIndonesianVoice()
  const rate = options.rate ?? 1
  let started = false

  const speakChunkAt = (index: number) => {
    if (generation !== activeGeneration) return

    if (index >= chunks.length) {
      options.onEnd?.()
      return
    }

    const current = chunks[index]
    const utterance = new window.SpeechSynthesisUtterance(current.text)
    utterance.lang = 'id-ID'
    utterance.rate = rate
    utterance.pitch = 1
    if (voice) {
      utterance.voice = voice
    }

    utterance.onstart = () => {
      if (generation !== activeGeneration) return
      if (!started) {
        started = true
        options.onStart?.()
      }
    }

    utterance.onend = () => {
      if (generation !== activeGeneration) return
      if (current.pauseAfterMs > 0) {
        activePauseTimer = setTimeout(() => {
          activePauseTimer = null
          speakChunkAt(index + 1)
        }, current.pauseAfterMs)
      } else {
        speakChunkAt(index + 1)
      }
    }

    utterance.onerror = (event) => {
      if (generation !== activeGeneration) return
      if (event.error === 'canceled' || event.error === 'interrupted') {
        return
      }
      options.onError?.()
    }

    synth.speak(utterance)
  }

  speakChunkAt(0)
}
