import { useState, useRef, useCallback } from 'react'

const DG_URL = 'wss://api.deepgram.com/v1/listen'

// Language code → Deepgram language tag
const DG_LANG = { en: 'en-US', fr: 'fr', de: 'de' }

function dgParams(language) {
  return new URLSearchParams({
    model:           'nova-2',
    language:        DG_LANG[language] ?? 'en-US',
    interim_results: 'true',
    endpointing:     '300',   // 300ms silence → speech_final fires quickly after a pause
    utterance_end_ms:'1000',  // force utterance end after 1s of no audio
    smart_format:    'true',
    no_delay:        'true',
    vad_events:      'true',
  }).toString()
}

async function captureTabAudio() {
  const stream = await navigator.mediaDevices.getDisplayMedia({
    video: { width: 1, height: 1 },
    audio: { echoCancellation: false, noiseSuppression: false, sampleRate: 16000 },
  })
  stream.getVideoTracks().forEach(t => t.stop())
  if (!stream.getAudioTracks().length) {
    stream.getTracks().forEach(t => t.stop())
    throw new Error('No audio was shared. In the dialog, make sure to tick "Share audio" before clicking Share.')
  }
  return stream
}

function bestMime() {
  for (const t of ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg']) {
    if (MediaRecorder.isTypeSupported(t)) return t
  }
  return ''
}

function newUttId(speaker) {
  return `${speaker}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
}

function openDeepgramChannel(tempKey, stream, speaker, language, onResult, onStatus) {
  const ws = new WebSocket(`${DG_URL}?${dgParams(language)}`, ['token', tempKey])

  let recorder    = null
  let uttId       = null
  let accumulated = ''
  let finalizeTimer = null  // auto-finalize if speech_final never fires

  function scheduleFinalize() {
    clearTimeout(finalizeTimer)
    finalizeTimer = setTimeout(() => {
      if (accumulated && uttId) {
        onResult({ id: uttId, text: accumulated, speaker, isFinal: true, timestamp: new Date().toISOString() })
        uttId = null
        accumulated = ''
      }
    }, 1500)  // 1.5s fallback — forces bubble to close if speech_final never fires
  }

  ws.onopen = () => {
    onStatus(`${speaker} channel connected`)
    const mimeType = bestMime()
    recorder = new MediaRecorder(stream, ...(mimeType ? [{ mimeType }] : []))
    recorder.ondataavailable = ({ data }) => {
      if (data.size > 0 && ws.readyState === WebSocket.OPEN) ws.send(data)
    }
    recorder.start(250)
  }

  ws.onmessage = ({ data }) => {
    try {
      const msg = JSON.parse(data)

      if (msg.type === 'SpeechStarted') {
        if (!uttId) {
          uttId       = newUttId(speaker)
          accumulated = ''
        }
        return
      }

      if (msg.type !== 'Results') return

      const text = msg.channel?.alternatives?.[0]?.transcript?.trim() ?? ''
      if (!uttId) { uttId = newUttId(speaker); accumulated = '' }

      if (!msg.is_final) {
        // Interim: show accumulated confirmed words + current unstable words
        const preview = accumulated ? (text ? `${accumulated} ${text}` : accumulated) : text
        if (preview) {
          onResult({ id: uttId, text: preview, speaker, isFinal: false, timestamp: new Date().toISOString() })
          scheduleFinalize()
        }
        return
      }

      // is_final: this chunk's words are confirmed — add to accumulator
      if (text) accumulated = accumulated ? `${accumulated} ${text}` : text

      if (msg.speech_final) {
        clearTimeout(finalizeTimer)
        // Utterance fully done — emit the complete sentence as final
        if (accumulated) {
          onResult({ id: uttId, text: accumulated, speaker, isFinal: true, timestamp: new Date().toISOString() })
        }
        uttId       = null
        accumulated = ''
      } else {
        // More speech coming — emit accumulated so far as still-in-progress
        if (accumulated) {
          onResult({ id: uttId, text: accumulated, speaker, isFinal: false, timestamp: new Date().toISOString() })
          scheduleFinalize()
        }
      }
    } catch { /* ignore parse errors */ }
  }

  ws.onerror = () => onStatus(`${speaker} channel error`)
  ws.onclose = () => onStatus(`${speaker} channel closed`)

  return function cleanup() {
    clearTimeout(finalizeTimer)
    recorder?.stop()
    if (ws.readyState === WebSocket.OPEN) ws.close()
  }
}

function friendlyError(err) {
  const name = err?.name ?? ''
  const msg  = err?.message ?? ''
  if (!navigator.mediaDevices?.getUserMedia) {
    return 'Microphone API not available. In Customer Support Workspace, switch the mashup to HTML type and add allow="microphone" to the iframe.'
  }
  if (name === 'NotAllowedError' || msg.includes('Permission denied') || msg.includes('denied')) {
    return 'Microphone access denied. In Customer Support Workspace, switch the mashup to HTML type and add allow="microphone" to the iframe.'
  }
  if (name === 'NotFoundError') {
    return 'No microphone found. Please connect a microphone and try again.'
  }
  if (msg.includes('/api/token') || msg.includes('token')) {
    return 'Could not reach the transcription server. Check that DEEPGRAM_API_KEY is set on Vercel.'
  }
  return msg || 'Unknown error starting capture.'
}

export function useTranscription({ onTranscript, language = 'en' }) {
  const [isCapturing,   setIsCapturing]   = useState(false)
  const [captureStatus, setCaptureStatus] = useState('idle')
  const [captureError,  setCaptureError]  = useState(null)
  const [customerAudio, setCustomerAudio] = useState(true)

  const cleanupFnsRef = useRef([])
  const streamsRef    = useRef([])
  const dgKeyRef      = useRef(null)
  const languageRef   = useRef(language)
  languageRef.current = language   // always current without re-creating callbacks

  const stopCapture = useCallback(() => {
    cleanupFnsRef.current.forEach(fn => fn())
    cleanupFnsRef.current = []
    streamsRef.current.forEach(s => s.getTracks().forEach(t => t.stop()))
    streamsRef.current = []
    dgKeyRef.current = null
    setIsCapturing(false)
    setCaptureStatus('idle')
    setCaptureError(null)
  }, [])

  const startCapture = useCallback(async () => {
    if (isCapturing) return
    setCaptureStatus('starting')
    setCaptureError(null)

    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw Object.assign(new Error('Microphone API unavailable'), { name: 'NotAllowedError' })
      }

      const tokenRes = await fetch('/api/token')
      if (!tokenRes.ok) throw new Error(`Could not reach /api/token (${tokenRes.status})`)
      const { key } = await tokenRes.json()
      dgKeyRef.current = key

      const lang = languageRef.current

      const micStream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, sampleRate: 16000 },
      })
      streamsRef.current.push(micStream)

      let tabStream = null
      try {
        tabStream = await captureTabAudio()
        streamsRef.current.push(tabStream)
        setCustomerAudio(true)
        tabStream.getAudioTracks()[0]?.addEventListener('ended', () => {
          setCustomerAudio(false)
          setCaptureStatus('active-mic-only')
        })
      } catch {
        setCustomerAudio(false)
      }

      const updateStatus = () => setCaptureStatus(tabStream ? 'active-full' : 'active-mic-only')

      // Agent always transcribed in English (agent speaks English regardless of customer language)
      cleanupFnsRef.current.push(openDeepgramChannel(key, micStream, 'agent', 'en', onTranscript, updateStatus))
      if (tabStream) {
        cleanupFnsRef.current.push(openDeepgramChannel(key, tabStream, 'customer', lang, onTranscript, updateStatus))
      }

      setIsCapturing(true)
      setCaptureStatus(tabStream ? 'active-full' : 'active-mic-only')
    } catch (err) {
      console.error('[useTranscription]', err)
      cleanupFnsRef.current.forEach(fn => fn())
      cleanupFnsRef.current = []
      streamsRef.current.forEach(s => s.getTracks().forEach(t => t.stop()))
      streamsRef.current = []
      dgKeyRef.current = null
      setIsCapturing(false)
      setCaptureError(friendlyError(err))
      setCaptureStatus('error')
    }
  }, [isCapturing, onTranscript, stopCapture])

  const addCustomerAudio = useCallback(() => {
    if (!isCapturing) return
    setCaptureError(null)

    const lang = languageRef.current
    const popup = window.open(
      `/capture.html?lang=${lang}`,
      'customerAudio',
      'width=460,height=420,resizable=no'
    )
    if (!popup) {
      setCaptureError('Popup was blocked. Please allow popups for this site and try again.')
      return
    }

    const onMessage = (event) => {
      if (event.source !== popup) return
      const { type, payload } = event.data ?? {}
      if (type === 'customer-audio-ready') {
        setCustomerAudio(true)
        setCaptureStatus('active-full')
        setCaptureError(null)
      } else if (type === 'transcript') {
        onTranscript(payload)
      } else if (type === 'customer-audio-ended') {
        setCustomerAudio(false)
        setCaptureStatus('active-mic-only')
      }
    }

    window.addEventListener('message', onMessage)

    const poll = setInterval(() => {
      if (popup.closed) {
        clearInterval(poll)
        window.removeEventListener('message', onMessage)
        setCustomerAudio(prev => {
          if (!prev) setCaptureStatus('active-mic-only')
          return false
        })
      }
    }, 500)

    cleanupFnsRef.current.push(() => {
      clearInterval(poll)
      window.removeEventListener('message', onMessage)
      if (!popup.closed) popup.close()
    })
  }, [isCapturing, onTranscript])

  return { isCapturing, captureStatus, captureError, customerAudio, startCapture, stopCapture, addCustomerAudio }
}
