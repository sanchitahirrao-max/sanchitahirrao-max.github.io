import { useState, useRef, useCallback, useEffect } from 'react'

const DG_STT_URL = 'wss://api.deepgram.com/v1/listen'
const DG_STT_PARAMS = new URLSearchParams({
  model:           'nova-2',
  language:        'en-US',
  interim_results: 'true',
  endpointing:     '500',
  smart_format:    'true',
  no_delay:        'true',
  vad_events:      'true',
}).toString()

function bestMime() {
  for (const t of ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg']) {
    if (MediaRecorder.isTypeSupported(t)) return t
  }
  return ''
}

/**
 * Manages the full voice loop:
 *   mic → Deepgram STT → /api/chat (Claude) → /api/speak (Deepgram TTS) → speaker
 *
 * Barge-in: when Deepgram sends SpeechStarted while the agent is speaking,
 * the TTS audio is cut immediately.
 *
 * @param {{ onTranscript, onAgentText, onStateChange }} opts
 */
export function useVoiceAgent({ onTranscript, onAgentText, onStateChange }) {
  const [state, setState]       = useState('idle')
  // idle | starting | listening | thinking | speaking | error
  const [error, setError]       = useState(null)

  const wsRef          = useRef(null)
  const recorderRef    = useRef(null)
  const micStreamRef   = useRef(null)
  const audioCtxRef    = useRef(null)
  const ttsSourceRef   = useRef(null)   // current playing AudioBufferSourceNode
  const historyRef     = useRef([])     // [{role,content}] conversation history
  const isSpeakingRef  = useRef(false)
  const abortCtrlRef   = useRef(null)   // AbortController for in-flight /api/chat

  const updateState = useCallback((s) => {
    setState(s)
    onStateChange?.(s)
  }, [onStateChange])

  const stopTTS = useCallback(() => {
    if (ttsSourceRef.current) {
      try { ttsSourceRef.current.stop() } catch {}
      ttsSourceRef.current = null
    }
    isSpeakingRef.current = false
  }, [])

  const stopAll = useCallback(() => {
    abortCtrlRef.current?.abort()
    stopTTS()
    recorderRef.current?.stop()
    wsRef.current?.close()
    micStreamRef.current?.getTracks().forEach(t => t.stop())
    wsRef.current      = null
    recorderRef.current = null
    micStreamRef.current = null
    historyRef.current   = []
    updateState('idle')
    setError(null)
  }, [stopTTS, updateState])

  // Play TTS audio returned as ArrayBuffer
  const playAudio = useCallback(async (arrayBuffer) => {
    if (!audioCtxRef.current || audioCtxRef.current.state === 'closed') {
      audioCtxRef.current = new AudioContext()
    }
    const ctx = audioCtxRef.current
    if (ctx.state === 'suspended') await ctx.resume()

    const decoded = await ctx.decodeAudioData(arrayBuffer)
    const source  = ctx.createBufferSource()
    source.buffer = decoded
    source.connect(ctx.destination)
    ttsSourceRef.current  = source
    isSpeakingRef.current = true

    return new Promise((resolve) => {
      source.onended = () => {
        isSpeakingRef.current = false
        ttsSourceRef.current  = null
        resolve()
      }
      source.start()
    })
  }, [])

  // Send a user utterance through Claude → TTS → speaker
  const handleUtterance = useCallback(async (text) => {
    if (!text.trim()) return
    onTranscript?.(text)

    historyRef.current.push({ role: 'user', content: text })
    updateState('thinking')

    try {
      abortCtrlRef.current = new AbortController()
      const chatRes = await fetch('/api/chat', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ history: historyRef.current }),
        signal:  abortCtrlRef.current.signal,
      })
      if (!chatRes.ok) throw new Error(`Chat error ${chatRes.status}`)
      const { reply } = await chatRes.json()

      historyRef.current.push({ role: 'assistant', content: reply })
      onAgentText?.(reply)
      updateState('speaking')

      const ttsRes = await fetch('/api/speak', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ text: reply }),
        signal:  abortCtrlRef.current.signal,
      })
      if (!ttsRes.ok) throw new Error(`TTS error ${ttsRes.status}`)

      const buf = await ttsRes.arrayBuffer()
      await playAudio(buf)
      updateState('listening')
    } catch (err) {
      if (err.name === 'AbortError') return   // barge-in or stop — not an error
      console.error('[voice agent]', err)
      setError(err.message)
      updateState('error')
    }
  }, [onTranscript, onAgentText, updateState, playAudio])

  const start = useCallback(async () => {
    if (state !== 'idle' && state !== 'error') return
    updateState('starting')
    setError(null)
    historyRef.current = []

    try {
      // Get Deepgram key
      const tokenRes = await fetch('/api/token')
      if (!tokenRes.ok) throw new Error('Could not get API token')
      const { key } = await tokenRes.json()

      // Mic
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, sampleRate: 16000 },
      })
      micStreamRef.current = stream

      // Deepgram STT WebSocket
      const ws = new WebSocket(`${DG_STT_URL}?${DG_STT_PARAMS}`, ['token', key])
      wsRef.current = ws
      let uttId = null
      let pendingFinal = null

      ws.onopen = () => {
        updateState('listening')
        const mime = bestMime()
        const recorder = new MediaRecorder(stream, ...(mime ? [{ mimeType: mime }] : []))
        recorderRef.current = recorder
        recorder.ondataavailable = ({ data }) => {
          if (data.size > 0 && ws.readyState === WebSocket.OPEN) ws.send(data)
        }
        recorder.start(250)
      }

      ws.onmessage = ({ data }) => {
        try {
          const msg = JSON.parse(data)

          // Barge-in: user started speaking while agent is talking
          if (msg.type === 'SpeechStarted') {
            uttId = `u-${Date.now()}`
            if (isSpeakingRef.current) {
              stopTTS()
              abortCtrlRef.current?.abort()
              updateState('listening')
            }
            return
          }

          if (msg.type !== 'Results') return
          const text = msg.channel?.alternatives?.[0]?.transcript?.trim()
          if (!uttId) uttId = `u-${Date.now()}`

          if (text && !msg.is_final) {
            onTranscript?.({ id: uttId, text, speaker: 'user', isFinal: false, timestamp: new Date().toISOString() })
          }

          if (text && msg.is_final) {
            pendingFinal = text
            onTranscript?.({ id: uttId, text, speaker: 'user', isFinal: true, timestamp: new Date().toISOString() })
          }

          if (msg.speech_final) {
            const toSend = pendingFinal
            uttId = null
            pendingFinal = null
            if (toSend) handleUtterance(toSend)
          }
        } catch {}
      }

      ws.onerror = () => { setError('Connection error'); updateState('error') }
      ws.onclose = () => { if (state === 'listening') updateState('idle') }

      // Greet the user
      await handleUtterance('__greet__')
    } catch (err) {
      console.error('[voice agent start]', err)
      setError(err.message || 'Failed to start')
      updateState('error')
    }
  }, [state, updateState, stopTTS, handleUtterance])

  // Cleanup on unmount
  useEffect(() => () => stopAll(), [stopAll])

  return { state, error, start, stop: stopAll }
}
