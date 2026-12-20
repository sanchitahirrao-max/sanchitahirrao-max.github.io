import { analyzeSentiment } from '../utils/analyzeSentiment'

function formatTime(timestamp) {
  const time = new Date(timestamp)
  return Number.isNaN(time.getTime()) ? '' : time.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}
export function TranscriptMessage({ message }) {
  const isAgent = message.speaker === 'agent'
  const speaker = isAgent ? 'You' : message.speaker === 'customer' ? 'Customer' : 'System'
  const sentiment = !isAgent && !message.isTranslation && message.isFinal !== false ? analyzeSentiment(message.text) : null
  return <article className={'tandem-turn ' + (isAgent ? 'is-representative ' : '') + (message.isTranslation ? 'is-translation' : '')}>
    {!isAgent && <span className="tandem-avatar" aria-hidden="true">{message.speaker === 'customer' ? 'C' : 'S'}</span>}
    <div className="tandem-bubble">
      <div className="tandem-bubble-meta"><span>{message.isTranslation ? 'Translated to ' + message.translationLang : speaker}</span><time dateTime={message.timestamp}>{formatTime(message.timestamp)}</time>{message.isFinal === false && <span>Speaking…</span>}</div>
      <p className={message.isFinal === false ? 'is-partial' : ''}>{message.text}</p>
      {sentiment && <span className="tandem-sentiment" style={{ color: sentiment.textColor, backgroundColor: sentiment.bg }}>{sentiment.emoji} {sentiment.label}</span>}
    </div>
  </article>
}
