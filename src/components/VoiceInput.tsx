import { useRef, useState } from 'react'
import { canTranscribe, transcribe } from '../ai'
import { useSettings, useT } from '../settings'

// The browser's built-in speech recognition (Safari and Chrome only offer it with a "webkit" prefix).
// TypeScript has no types for it, so it is typed as `any`.
// oxlint-disable-next-line typescript/no-explicit-any
const SpeechRecognition = (window as any).SpeechRecognition ?? (window as any).webkitSpeechRecognition

/**
 * Microphone button. Uses the browser's speech recognition when it works; otherwise records audio and sends it
 * to the AI provider for transcription (if the provider can). Each recognised piece of text is passed to onText.
 */
export function VoiceInput({ onText }: { onText: (text: string) => void }) {
  const t = useT()
  const { language } = useSettings().settings
  const [status, setStatus] = useState<'idle' | 'listening' | 'transcribing'>('idle')
  const [error, setError] = useState('')
  const stopListening = useRef(() => {}) // stops whichever is running: speech recognition or the recorder

  function listenWithBrowser() {
    const recognition = new SpeechRecognition()
    recognition.lang = language === 'tr' ? 'tr-TR' : 'en-US'
    recognition.continuous = true
    // Only the results that are new since the last event (results[i][0] is the best guess for phrase i).
    recognition.onresult = (event: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }>> }) =>
      onText(
        Array.from(event.results)
          .slice(event.resultIndex)
          .map((result) => result[0].transcript)
          .join(' '),
      )
    recognition.onerror = (event: { error: string }) => {
      if (event.error === 'aborted') return // we stopped it ourselves
      // Speech recognition is often blocked in home-screen apps on iPhone: fall back to recording.
      if (event.error !== 'no-speech' && canTranscribe()) recordAndTranscribe()
      else setError(t('voiceError', { error: event.error }))
    }
    const stopRecognition = () => recognition.stop()
    // onend also fires after we fell back to recording; then stopListening points at the recorder and we stay busy.
    recognition.onend = () => {
      if (stopListening.current === stopRecognition) setStatus('idle')
    }
    recognition.start()
    stopListening.current = stopRecognition
    setStatus('listening')
  }

  async function recordAndTranscribe() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const recorder = new MediaRecorder(stream)
      const chunks: Blob[] = []
      recorder.ondataavailable = (event) => chunks.push(event.data)
      recorder.onstop = async () => {
        stream.getTracks().forEach((track) => track.stop())
        setStatus('transcribing')
        try {
          onText(await transcribe(new Blob(chunks, { type: recorder.mimeType })))
        } catch (e) {
          setError(String(e))
        }
        setStatus('idle')
      }
      recorder.start()
      stopListening.current = () => recorder.stop()
      setStatus('listening')
    } catch (e) {
      setError(String(e))
      setStatus('idle')
    }
  }

  function start() {
    setError('')
    if (SpeechRecognition) listenWithBrowser()
    else if (canTranscribe()) recordAndTranscribe()
    else setError(t('voiceUnavailable'))
  }

  return (
    <div>
      <button
        type="button"
        className={status === 'listening' ? 'btn danger big' : 'btn big'}
        disabled={status === 'transcribing'}
        onClick={status === 'listening' ? () => stopListening.current() : start}
      >
        {status === 'listening' ? `⏹ ${t('stopRecording')}` : status === 'transcribing' ? t('transcribing') : `🎤 ${t('speak')}`}
      </button>
      {error && <p className="error">{error}</p>}
    </div>
  )
}
