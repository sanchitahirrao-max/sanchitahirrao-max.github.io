import { useEffect, useRef } from 'react'
import { TranscriptMessage } from './TranscriptMessage'
import { SentimentSummary } from './SentimentSummary'
import { TandemIcon } from './TandemIcon'

export function TranscriptPanel({ messages, callEnded, isListening = false }) {
  const containerRef = useRef(null)
  const previousHeight = useRef(0)
  useEffect(() => {
    const container = containerRef.current
    if (!container) return
    const wasNearEnd = previousHeight.current - container.scrollTop - container.clientHeight < 120
    if (messages.length === 1 || (messages.length > 0 && wasNearEnd)) container.scrollTop = container.scrollHeight
    previousHeight.current = container.scrollHeight
  }, [messages.length])
  return <div ref={containerRef} className="tandem-transcript" role="log" aria-live="polite" aria-label="Live call transcript">
    {messages.length === 0 ? <div className="tandem-welcome">
      <span className="tandem-welcome-mark"><TandemIcon size={42} /></span>
      <h2>Good conversations start with listening.</h2>
      <p>AI Agent Assist keeps the conversation in focus and brings the right knowledge, replies, and next steps into reach.</p>
      <div className="tandem-welcome-features"><span>Live conversation</span><span>Grounded guidance</span><span>Less wrap-up work</span></div>
      <p className="tandem-welcome-hint">{isListening ? <><strong>Microphone live.</strong> Start speaking and your words will appear here.</> : <>Choose <strong>Demo Call</strong> to explore a complete support conversation.</>}</p>
    </div> : messages.map(message => <TranscriptMessage key={message.id} message={message} />)}
    {callEnded && messages.length > 0 && <details className="tandem-sentiment-details"><summary>Review customer sentiment</summary><SentimentSummary messages={messages} /></details>}
  </div>
}
