import { useState, useEffect, useRef, useCallback } from 'react'

const INITIAL_RETRY_MS = 1_000
const MAX_RETRY_MS    = 30_000

/**
 * Manages a WebSocket connection with exponential-backoff reconnect.
 *
 * Incoming message shape (from backend):
 *   { type: "transcript", text: string, timestamp: string }
 *
 * Extended shape — all fields optional, widget degrades gracefully:
 *   { ...above, id?: string, isFinal?: boolean, speaker?: "agent"|"customer" }
 *
 * speaker is used to render left/right chat bubbles.
 * When the same `id` arrives twice (partial → final update) the message
 * is replaced in-place so the list doesn't grow.
 *
 * @param {string} url  WebSocket URL
 * @returns {{ messages, status, clearTranscript }}
 */
export function useWebSocket(url) {
  const [messages, setMessages] = useState([])
  // 'connecting' | 'connected' | 'reconnecting' | 'disconnected'
  const [status, setStatus]     = useState('connecting')

  const wsRef          = useRef(null)
  const retryTimerRef  = useRef(null)
  const retryDelayRef  = useRef(INITIAL_RETRY_MS)
  const mountedRef     = useRef(true)

  useEffect(() => {
    mountedRef.current = true
    if (!url) { setStatus('disconnected'); return () => { mountedRef.current = false } }

    function scheduleRetry() {
      const delay = retryDelayRef.current
      retryDelayRef.current = Math.min(delay * 2, MAX_RETRY_MS)
      retryTimerRef.current = setTimeout(() => {
        if (mountedRef.current) connect()
      }, delay)
    }

    function connect() {
      if (!mountedRef.current) return

      let ws
      try {
        ws = new WebSocket(url)
      } catch (err) {
        console.error('[WS] Invalid URL or connection refused:', err)
        setStatus('disconnected')
        scheduleRetry()
        return
      }

      wsRef.current = ws

      ws.onopen = () => {
        if (!mountedRef.current) return
        setStatus('connected')
        retryDelayRef.current = INITIAL_RETRY_MS   // reset backoff on success
      }

      ws.onmessage = ({ data }) => {
        if (!mountedRef.current) return
        try {
          const msg = JSON.parse(data)
          if (msg.type !== 'transcript') return

          /** Normalise to an internal entry — `id` is required for dedup */
          const entry = {
            id:        msg.id ?? `${msg.timestamp}-${Math.random().toString(36).slice(2, 9)}`,
            text:      msg.text,
            timestamp: msg.timestamp,
            isFinal:   msg.isFinal ?? true,
            speaker:   msg.speaker ?? 'unknown',  // 'agent' | 'customer' | 'unknown'
          }

          setMessages(prev => {
            const idx = prev.findIndex(m => m.id === entry.id)
            if (idx !== -1) {
              // Partial → final in-place update (no list growth)
              const next = [...prev]
              next[idx] = entry
              return next
            }
            return [...prev, entry]
          })
        } catch {
          // Silently drop malformed frames
        }
      }

      ws.onclose = () => {
        if (!mountedRef.current) return
        setStatus('reconnecting')
        scheduleRetry()
      }

      // onerror always fires just before onclose, so we only need to close
      ws.onerror = () => ws.close()
    }

    connect()

    return () => {
      mountedRef.current = false
      clearTimeout(retryTimerRef.current)
      if (wsRef.current) {
        wsRef.current.onclose = null   // prevent retry on intentional teardown
        wsRef.current.close()
      }
    }
  }, [url])

  const clearTranscript = useCallback(() => setMessages([]), [])

  return { messages, status, clearTranscript }
}
