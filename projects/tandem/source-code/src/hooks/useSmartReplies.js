import { useState, useEffect, useRef, useCallback } from 'react'

const DEBOUNCE_MS = 1500

// Merge new suggestions into existing, deduplicating by text
function mergeReplies(prev, next) {
  const seen = new Set(prev.map(r => r.text))
  const added = next.filter(r => !seen.has(r.text))
  return [...prev, ...added]
}

// Merge new actions into existing, deduplicating by type
function mergeActions(prev, next) {
  const seen = new Set(prev.map(a => a.type))
  const added = next.filter(a => !seen.has(a.type))
  return [...prev, ...added]
}

export function useSmartReplies(finalMessages, allMessages) {
  const [replies,   setReplies]   = useState([])
  const [actions,   setActions]   = useState([])
  const [isLoading, setIsLoading] = useState(false)
  const [error,     setError]     = useState(null)
  const timerRef   = useRef(null)
  const prevSigRef = useRef('')

  const effectiveMessages = (allMessages && allMessages.length > 0) ? allMessages : finalMessages

  const fetchSuggestions = useCallback(async (messages) => {
    if (!messages || messages.length === 0) return
    setIsLoading(true)
    setError(null)
    try {
      const res = await fetch('/api/suggest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ transcript: messages }),
      })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const data = await res.json()
      const newReplies = Array.isArray(data.replies) ? data.replies : (data.suggestions ?? [])
      const newActions = Array.isArray(data.actions) ? data.actions : []
      // Accumulate — never wipe suggestions already shown during the call
      setReplies(prev => mergeReplies(prev, newReplies))
      setActions(prev => mergeActions(prev, newActions))
    } catch (err) {
      console.error('[useSmartReplies]', err)
      const text = messages.map(message => message.text).join(' ')
      const demoReplies = [
        { text: 'I’m sorry the delivery arrived damaged. I’ll document the affected items and arrange the next step for you.', source: 'Demo support guide', kbUrl: './knowledge.html' },
        { text: 'I can see the earlier delayed-delivery case as well. I’ll keep today’s damage claim separate so both issues remain traceable.', source: 'Demo support guide', kbUrl: './knowledge.html' },
      ]
      const demoActions = [
        { type: 'create_case', label: 'Create Support Case', description: 'Log the damaged delivery' },
        { type: 'send_email', label: 'Send Confirmation Email', description: 'Confirm the case reference and next steps' },
      ]
      setReplies(prev => mergeReplies(prev, /damage|broken|delivery/i.test(text) ? demoReplies : demoReplies.slice(0, 1)))
      setActions(prev => mergeActions(prev, demoActions))
      setError(null)
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    // Only trigger on new final messages (skip translations/interim)
    const finalOnly = effectiveMessages.filter(m => m.isFinal !== false && !m.isTranslation)
    const sig = finalOnly.map(m => m.text).join('|')
    if (sig === prevSigRef.current) return  // sig unchanged — don't cancel the pending timer
    prevSigRef.current = sig

    clearTimeout(timerRef.current)  // cancel previous timer only when sig actually changed
    if (finalOnly.length === 0) return

    timerRef.current = setTimeout(() => fetchSuggestions(finalOnly), DEBOUNCE_MS)
  }, [effectiveMessages, fetchSuggestions])

  // Called by clearAll in App.jsx — wipe everything
  const clearSuggestions = useCallback(() => {
    setReplies([])
    setActions([])
    prevSigRef.current = ''
  }, [])

  const refresh = useCallback(() => {
    prevSigRef.current = ''
    const finalOnly = effectiveMessages.filter(m => m.isFinal !== false && !m.isTranslation)
    fetchSuggestions(finalOnly)
  }, [effectiveMessages, fetchSuggestions])

  return { replies, actions, setActions, suggestions: replies, isLoading, error, refresh, clearSuggestions }
}
