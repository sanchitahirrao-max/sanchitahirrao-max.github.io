import { useMemo } from 'react'
import { analyzeSentiment } from '../utils/analyzeSentiment'

const SENTIMENT_ORDER = ['Delighted', 'Satisfied', 'Neutral', 'Frustrated', 'Upset']
const SENTIMENT_COLORS = {
  Delighted:  { bar: '#256F3A', bg: '#EBF5CB', text: '#256F3A', emoji: '😄' },
  Satisfied:  { bar: '#30914C', bg: '#F5FAE5', text: '#30914C', emoji: '🙂' },
  Neutral:    { bar: '#677D7E', bg: '#E6F1FB', text: '#677D7E', emoji: '😐' },
  Frustrated: { bar: '#DD6100', bg: '#FFF8D6', text: '#B44F00', emoji: '😟' },
  Upset:      { bar: '#E90B0B', bg: '#FFEAF4', text: '#AA0808', emoji: '😠' },
}

// Map comparative score to a 0–100 scale for the gauge
// Range: -0.5 → +0.5 mapped to 0 → 100
function scoreToPercent(comparative) {
  return Math.round(Math.min(100, Math.max(0, (comparative + 0.5) * 100)))
}

export function SentimentSummary({ messages }) {
  const analysis = useMemo(() => {
    // Only analyze final customer messages (not translations)
    const customerMsgs = messages.filter(
      m => m.speaker === 'customer' && m.isFinal !== false && !m.isTranslation && m.text?.trim()
    )
    if (customerMsgs.length === 0) return null

    // Analyze each message
    const results = customerMsgs
      .map(m => analyzeSentiment(m.translation ?? m.text))
      .filter(Boolean)

    if (results.length === 0) return null

    // Count per label
    const counts = {}
    SENTIMENT_ORDER.forEach(l => { counts[l] = 0 })
    results.forEach(r => { counts[r.label] = (counts[r.label] ?? 0) + 1 })

    // Overall: most frequent label
    const dominant = SENTIMENT_ORDER.reduce((best, l) => counts[l] > counts[best] ? l : best, 'Neutral')
    const cfg = SENTIMENT_COLORS[dominant]

    // Timeline: sentiment per message (for spark chart)
    const timeline = customerMsgs.map((m, i) => {
      const s = analyzeSentiment(m.translation ?? m.text)
      return { index: i, label: s?.label ?? 'Neutral', emoji: s?.emoji ?? '😐' }
    })

    return { dominant, cfg, counts, timeline, total: results.length }
  }, [messages])

  if (!analysis) return null

  const { dominant, cfg, counts, timeline, total } = analysis
  const maxCount = Math.max(...Object.values(counts), 1)

  return (
    <div style={{
      flexShrink: 0,
      margin: '8px 12px 12px',
      backgroundColor: '#FFFFFF',
      border: `1px solid ${cfg.bg}`,
      borderTop: `3px solid ${cfg.bar}`,
      borderRadius: '8px',
      padding: '12px 14px',
      boxShadow: '0 1px 4px rgba(0,0,0,0.06)',
    }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
        <span style={{ fontSize: '18px', fontWeight: '700', color: '#21383B' }}>
          Customer Sentiment
        </span>
        <span style={{
          display: 'inline-flex', alignItems: 'center', gap: '5px',
          fontSize: '14px', fontWeight: '700',
          color: cfg.text, backgroundColor: cfg.bg,
          border: `1px solid ${cfg.bar}`,
          borderRadius: '20px', padding: '2px 10px',
        }}>
          {cfg.emoji} {dominant}
        </span>
      </div>

      {/* Mini bar chart */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', marginBottom: '12px' }}>
        {SENTIMENT_ORDER.filter(l => counts[l] > 0).map(label => {
          const c = SENTIMENT_COLORS[label]
          const pct = Math.round((counts[label] / maxCount) * 100)
          return (
            <div key={label} style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
              <span style={{ fontSize: '16px', width: '14px', textAlign: 'center', flexShrink: 0 }}>{c.emoji}</span>
              <span style={{ fontSize: '16px', color: '#677D7E', width: '68px', flexShrink: 0 }}>{label}</span>
              <div style={{ flex: 1, height: '8px', backgroundColor: '#E6F1FB', borderRadius: '4px', overflow: 'hidden' }}>
                <div style={{
                  height: '100%', width: `${pct}%`,
                  backgroundColor: c.bar, borderRadius: '4px',
                  transition: 'width 0.5s ease',
                }} />
              </div>
              <span style={{ fontSize: '16px', color: '#677D7E', width: '16px', textAlign: 'right', flexShrink: 0 }}>
                {counts[label]}
              </span>
            </div>
          )
        })}
      </div>

      {/* Sentiment timeline dots */}
      {timeline.length > 1 && (
        <div>
          <p style={{ fontSize: '14px', color: '#677D7E', margin: '0 0 5px', fontWeight: '600', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
            Conversation Timeline
          </p>
          <div style={{ display: 'flex', alignItems: 'center', gap: '3px', flexWrap: 'wrap' }}>
            {timeline.map((t, i) => {
              const c = SENTIMENT_COLORS[t.label]
              return (
                <div key={i} title={`Message ${i + 1}: ${t.label}`} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '2px' }}>
                  <span style={{ fontSize: '16px', lineHeight: 1 }}>{t.emoji}</span>
                  <div style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: c.bar }} />
                </div>
              )
            })}
            {timeline.length > 1 && (
              <span style={{ fontSize: '16px', color: '#677D7E', marginLeft: '4px' }}>
                {total} messages analysed
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
