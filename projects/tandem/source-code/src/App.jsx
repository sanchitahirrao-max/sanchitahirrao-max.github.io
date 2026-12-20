import { useState, useCallback, useMemo, useEffect, useRef } from 'react'
import { useWebSocket }        from './hooks/useWebSocket'
import { useTranscription }    from './hooks/useTranscription'
import { TranscriptPanel }     from './components/TranscriptPanel'
import { TandemIcon }           from './components/TandemIcon'
import { AudioCaptureButton }  from './components/AudioCaptureButton'
import { TandemPanel }        from './components/TandemPanel'
import { LanguageSelector }    from './components/LanguageSelector'

const WS_URL = import.meta.env.VITE_WS_URL || null

function readCallContext() {
  const p = new URLSearchParams(window.location.search)
  return {
    phone:       p.get('phone')       || p.get('PhoneNumber')    || p.get('CallerPhoneNumber') || null,
    callId:      p.get('callId')      || p.get('CallId')         || p.get('TicketID')          || null,
    accountId:   p.get('accountId')   || p.get('AccountId')      || p.get('account_id')        || null,
    accountName: p.get('accountName') || p.get('AccountName')    || p.get('account_name')      || null,
    contactName: p.get('contactName') || p.get('ContactName')    || p.get('contact_name')      || null,
  }
}

function formatElapsed(sec) {
  const m = String(Math.floor(sec / 60)).padStart(2, '0')
  const s = String(sec % 60).padStart(2, '0')
  return `${m}:${s}`
}

function mergeMessage(prev, msg) {
  const idx = prev.findIndex(m => m.id === msg.id)
  if (idx !== -1) {
    const next = [...prev]; next[idx] = msg; return next
  }
  return [...prev, msg]
}

const LANG_LABEL = { fr: 'French', de: 'German', en: 'English' }

export default function App() {
  const { phone, callId, accountId, accountName, contactName } = readCallContext()
  const hasCallContext = !!(phone || callId)


  // ── Language selection ─────────────────────────────────────────
  const [demoRunning, setDemoRunning] = useState(false)
  const [isDemoSession, setIsDemoSession] = useState(false)
  const demoTimers = useRef([])
  useEffect(() => () => demoTimers.current.forEach(clearTimeout), [])

  const [language, setLanguage] = useState('off')

  // ── Message sources ────────────────────────────────────────────
  const { messages: wsMessages, status, clearTranscript: clearWs } = useWebSocket(WS_URL)

  const [liveMessages, setLiveMessages] = useState([])
  const [manualText, setManualText] = useState('')
  const addLiveMessage = useCallback(msg => {
    setLiveMessages(prev => mergeMessage(prev, msg))
  }, [])

  const submitManualText = useCallback(event => {
    event.preventDefault()
    const text = manualText.trim()
    if (!text) return
    addLiveMessage({
      id: `manual-${Date.now()}`,
      speaker: 'customer',
      text,
      isFinal: true,
      timestamp: new Date().toISOString(),
    })
    setManualText('')
  }, [manualText, addLiveMessage])

  const { isCapturing, captureStatus, captureError, customerAudio, startCapture, stopCapture, addCustomerAudio } =
    useTranscription({ onTranscript: addLiveMessage, language })

  // Auto-trigger customer audio capture as soon as mic-only mode is active
  const autoTriggeredRef = useRef(false)
  useEffect(() => {
    if (captureStatus === 'active-mic-only' && !autoTriggeredRef.current) {
      autoTriggeredRef.current = true
      addCustomerAudio()
    }
    if (captureStatus === 'idle' || captureStatus === 'active-full') {
      autoTriggeredRef.current = false
    }
  }, [captureStatus, addCustomerAudio])

  const allMessages = useMemo(() =>
    [...wsMessages, ...liveMessages].sort(
      (a, b) => new Date(a.timestamp) - new Date(b.timestamp)
    ),
    [wsMessages, liveMessages]
  )

  // callEnded = had messages + now stopped (must be after allMessages is defined)
  const hadMessagesRef = useRef(false)
  useEffect(() => { if (allMessages.length > 0) hadMessagesRef.current = true }, [allMessages.length])
  const callEnded = !isCapturing && !demoRunning && status !== 'connected' && hadMessagesRef.current && allMessages.length > 0

  // ── Translation map: { [msgId]: string } ──────────────────────
  // Kept separate from both wsMessages and liveMessages so relay
  // Auto-translate: when a language is selected, ALL messages (customer + agent)
  // are translated TO that language and shown as a translation bubble.
  // Both customer and agent can speak any language — everything appears in the chosen language.
  const [translations, setTranslations] = useState({})
  const translatedIdsRef = useRef(new Set())
  const prevLanguageRef  = useRef(language)

  useEffect(() => {
    if (language === 'off') return

    // Language changed — wipe existing translations so everything re-translates
    if (language !== prevLanguageRef.current) {
      prevLanguageRef.current = language
      setTranslations({})
      translatedIdsRef.current = new Set()
    }

    allMessages.forEach(msg => {
      if (
        msg.isFinal === false ||
        translatedIdsRef.current.has(msg.id) ||
        msg.isTranslation
      ) return
      if (msg.speaker !== 'customer' && msg.speaker !== 'agent') return

      translatedIdsRef.current.add(msg.id)
      fetch('/api/translate', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ text: msg.text, from: 'auto', to: language }),
      })
        .then(r => r.json())
        .then(({ translation, skipped }) => {
          if (!skipped && translation && translation !== msg.text) {
            setTranslations(prev => ({ ...prev, [msg.id]: translation }))
          }
        })
        .catch(() => {})
    })
  }, [allMessages, language])

  // Build the merged message list with translation bubbles inserted after each original.
  const allMessagesWithTranslations = useMemo(() => {
    const result = []
    allMessages.forEach(m => {
      const t = translations[m.id]
      result.push(t && m.speaker === 'customer' ? { ...m, translation: t } : m)
      if (t) {
        result.push({
          id:               `${m.id}-translation`,
          text:             t,
          speaker:          m.speaker,
          isTranslation:    true,
          translationLang:  LANG_LABEL[language] ?? language,
          translationDirection: 'to-lang',  // always translating TO the selected language
          isFinal:          true,
          timestamp:        m.timestamp,
        })
      }
    })
    return result
  }, [allMessages, translations, language])

  const clearSuggestionsRef = useRef(null)

  const clearAll = useCallback(() => {
    demoTimers.current.forEach(clearTimeout)
    demoTimers.current = []
    setDemoRunning(false)
    setIsDemoSession(false)
    setIsDemoSession(false)
    hadMessagesRef.current = false
    setElapsed(0)
    clearWs()
    setLiveMessages([])
    setManualText('')
    setTranslations({})
    translatedIdsRef.current = new Set()
    clearSuggestionsRef.current?.()
  }, [clearWs])

  // ── Call timer ─────────────────────────────────────────────────
  const [elapsed, setElapsed] = useState(0)
  useEffect(() => {
    if (status !== 'connected' && !isCapturing && !demoRunning) return
    const iv = setInterval(() => setElapsed(s => s + 1), 1000)
    return () => clearInterval(iv)
  }, [status, isCapturing, demoRunning])

  const finalMessages = useMemo(
    () => allMessagesWithTranslations.filter(m => m.isFinal !== false),
    [allMessagesWithTranslations]
  )

  const startDemo = () => {
    clearAll()
    setDemoRunning(true)
    setIsDemoSession(true)
    setIsDemoSession(true)
const demoLines = [
                  { speaker: 'agent',    text: "Good morning, Northstar Delivery customer service, this is James speaking. How can I help?", delay: 0 },
                  { speaker: 'customer', text: "Hi James. I am Dennis Moore. I'm calling about order ORD1234 — a delivery of reagent kits for our lab at Acme Labs It arrived this morning but the box was damaged and some of the kits inside are broken.", delay: 700 },
                  { speaker: 'agent',    text: "Thank you Mr Moore, I've pulled up order ORD1234. Before I raise the claim — was the damage noted by the Northstar Delivery driver at delivery? I'm just checking the delivery scan here for any damage notation.", delay: 1600 },
                  { speaker: 'customer', text: "This is actually the second issue we've had this month — we already have an open case, reference TMP3571, from a delayed shipment last week.", delay: 2700 },
                  { speaker: 'agent',    text: "I'm sorry to hear that Mr Moore, especially given you already have an open case with us. Let me look up both. I can see case TMP3571 — that's currently with our trace team. For today's damaged delivery, I'll need to open a separate case. Do you still have the original packaging?", delay: 3600 },
                  { speaker: 'customer', text: "Yes, everything is here. I can take photos now if that helps.", delay: 5000 },
                  { speaker: 'agent',    text: "That's really helpful — please do. I'm opening a damage claim now. Because these are medical supplies needed urgently in the lab, I'm flagging this for priority handling so your supplier can arrange a replacement shipment straight away, without waiting for the claim to be resolved.", delay: 5800 },
                  { speaker: 'customer', text: "Thank you. Can you send me a confirmation with the new case number? I need it for our lab quality log.", delay: 7300 },
                  { speaker: 'agent',    text: "Of course. Your new case reference is TMP3588. I'm sending a confirmation email now with the case number, next steps, and photo upload instructions. Is there anything else I can help with?", delay: 8100 },
                  { speaker: 'customer', text: "No, that's everything. Thank you James.", delay: 9400 },
                  { speaker: 'agent',    text: "You're welcome. I'm sorry for the inconvenience. You'll have the email shortly — have a good day.", delay: 9900 },
                ]

    const now = Date.now()
    demoLines.forEach((line, i) => {
      demoTimers.current.push(setTimeout(() => addLiveMessage({
        id: 'demo-' + i, speaker: line.speaker, text: line.text,
        isFinal: true, timestamp: new Date(now + line.delay).toISOString(),
      }), line.delay))
    })
    demoTimers.current.push(setTimeout(() => setDemoRunning(false), 10100))
  }
  const sessionName = contactName || (isDemoSession ? 'Dennis Moore' : allMessages.length ? 'Live customer conversation' : 'Your next conversation')
  const sessionStatus = demoRunning ? 'Demo in progress' : isCapturing || status === 'connected' ? 'Listening' : allMessages.length ? 'Conversation complete' : 'Ready when you are'

  return (
    <div className="tandem-app">
      <header className="tandem-topbar">
        <a className="tandem-brand" href="./" aria-label="AI Agent Assist home"><TandemIcon size={30} /><span>AI Agent Assist</span></a>
        <nav aria-label="Workspace navigation">
          <a href="#conversation">Conversation</a>
          <a href="#assist-shelf">Assistance</a>
          <a href="./knowledge.html" target="_blank" rel="noopener noreferrer">Knowledge base ↗</a>
        </nav>
        <div className="tandem-presence"><span className={demoRunning || isCapturing ? 'live-dot is-live' : 'live-dot'} />{sessionStatus}</div>
      </header>
      <main className="tandem-canvas">
        <section className="tandem-session-header" aria-label="Current session">
          <div><p className="tandem-eyebrow">A little support, right beside you</p><h1>{sessionName}</h1><p className="tandem-session-detail">{isDemoSession ? 'Damaged delivery · Order ORD1234' : allMessages.length ? 'Live conversation' : 'Listen, understand, and find the next helpful step.'}{accountName && ' · ' + accountName}</p>{hasCallContext && <p className="tandem-session-detail">{phone}{callId && ' · Session ' + callId}</p>}</div>
          <div className="tandem-session-status"><span>{formatElapsed(elapsed)}</span><span className="tandem-avatar">{isDemoSession ? 'DM' : 'CS'}</span></div>
        </section>
        <div className="tandem-toolbar">
          <div className="tandem-toolbar-controls"><LanguageSelector value={language} onChange={setLanguage} disabled={isCapturing || demoRunning} /><AudioCaptureButton captureStatus={captureStatus} captureError={captureError} onStart={startCapture} onStop={stopCapture} onAddCustomerAudio={addCustomerAudio} /></div>
          <div className="tandem-toolbar-controls"><button className="tandem-button tandem-primary" onClick={startDemo} disabled={isCapturing}>{demoRunning ? 'Restart demo' : 'Demo Call'}</button>{allMessages.length > 0 && <button className="tandem-button" onClick={clearAll}>Clear conversation</button>}</div>
        </div>
        <div className="tandem-workspace-grid">
          <div className="tandem-workspace-column tandem-assistance-column">
            <TandemPanel finalMessages={finalMessages} allMessages={allMessagesWithTranslations} callEnded={callEnded} callContext={{ accountId, accountName, contactName, phone, callId }} onClearSuggestions={fn => { clearSuggestionsRef.current = fn }} />
          </div>
          <section id="conversation" className="tandem-workspace-column tandem-conversation-section" aria-labelledby="transcript-heading">
            <div className="tandem-column-heading">
              <div><p className="tandem-eyebrow">Customer conversation</p><h2 id="transcript-heading">Live transcript</h2></div>
              <span className="tandem-column-status"><span className={demoRunning || isCapturing ? 'live-dot is-live' : 'live-dot'} />{allMessages.length ? `${allMessages.length} turns` : isCapturing ? 'Listening…' : 'Waiting'}</span>
            </div>
            <TranscriptPanel messages={allMessagesWithTranslations} callEnded={callEnded} isListening={isCapturing} />
            <form className="tandem-manual-composer" onSubmit={submitManualText}>
              <label htmlFor="manual-customer-text">Type or paste what the customer said</label>
              <textarea
                id="manual-customer-text"
                value={manualText}
                onChange={event => setManualText(event.target.value)}
                onKeyDown={event => {
                  if (event.key === 'Enter' && !event.shiftKey) submitManualText(event)
                }}
                placeholder="Example: My delivery arrived damaged and I need a replacement by tomorrow."
                rows="3"
              />
              <div className="tandem-composer-footer">
                <span>Press Enter to analyze · Shift + Enter for a new line</span>
                <button className="tandem-button tandem-primary" type="submit" disabled={!manualText.trim()}>Analyze text</button>
              </div>
            </form>
          </section>
        </div>
        <footer className="tandem-footer"><span>Thoughtful support. One conversation at a time.</span><span>Public portfolio demo</span></footer>
      </main>
    </div>
  )
}
