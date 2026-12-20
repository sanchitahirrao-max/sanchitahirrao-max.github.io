import { useState } from 'react'
import { useSmartReplies } from '../hooks/useSmartReplies'

function CopyIcon({ size = 12 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <rect x="9" y="9" width="13" height="13" rx="2" />
      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
    </svg>
  )
}

function CheckIcon({ size = 12 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <polyline points="20 6 9 17 4 12" />
    </svg>
  )
}

function SuggestionCard({ suggestion, index }) {
  const [copied, setCopied] = useState(false)

  const handleCopy = () => {
    navigator.clipboard.writeText(suggestion.text).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    })
  }

  return (
    <div style={{
      backgroundColor: '#FFFFFF',
      border: '1px solid #EAE5FF',
      borderLeft: '3px solid #126C68',
      borderRadius: '8px',
      padding: '10px 12px',
      display: 'flex', flexDirection: 'column', gap: '8px',
      boxShadow: '0 1px 4px rgba(97,53,254,0.07)',
      animation: 'fadeSlideIn 0.22s ease both',
      animationDelay: `${index * 60}ms`,
      transition: 'box-shadow 0.15s',
    }}
      onMouseEnter={e => { e.currentTarget.style.boxShadow = '0 3px 10px rgba(97,53,254,0.14)' }}
      onMouseLeave={e => { e.currentTarget.style.boxShadow = '0 1px 4px rgba(97,53,254,0.07)' }}
    >
      <p style={{ fontSize: '17px', color: '#21383B', lineHeight: '1.55', margin: 0 }}>
        {suggestion.text}
      </p>

      <div style={{ display: 'flex', alignItems: 'center', gap: '5px', flexWrap: 'wrap' }}>
        {suggestion.source && (
          <span style={{
            fontSize: '15px', fontWeight: '600',
            color: '#126C68', backgroundColor: '#E6F1FB',
            border: '1px solid #D5E3EF',
            borderRadius: '20px', padding: '2px 8px',
            whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
            maxWidth: '130px',
          }} title={`From KB: ${suggestion.source}`}>
            📄 {suggestion.source}
          </span>
        )}
        {suggestion.kbUrl && (
          <a
            href={suggestion.kbUrl}
            target="_blank"
            rel="noopener noreferrer"
            style={{
              display: 'inline-flex', alignItems: 'center', gap: '3px',
              fontSize: '15px', fontWeight: '600',
              color: '#126C68', textDecoration: 'none',
              backgroundColor: '#E6F1FB',
              border: '1px solid #D5E3EF',
              borderRadius: '20px', padding: '2px 8px',
              whiteSpace: 'nowrap', flexShrink: 0,
            }}
            onMouseEnter={e => { e.currentTarget.style.backgroundColor = '#C5E8FF' }}
            onMouseLeave={e => { e.currentTarget.style.backgroundColor = '#E6F1FB' }}
          >
            ↗ Article
          </a>
        )}
        <button
          onClick={handleCopy}
          title={copied ? 'Copied!' : 'Copy to clipboard'}
          style={{
            marginLeft: 'auto',
            display: 'inline-flex', alignItems: 'center', gap: '4px',
            fontSize: '15px', fontWeight: '600',
            color: copied ? '#256F3A' : '#126C68',
            backgroundColor: copied ? '#F5FAE5' : '#E6F1FB',
            border: `1px solid ${copied ? '#30914C' : '#D5E3EF'}`,
            borderRadius: '20px', padding: '3px 10px',
            cursor: 'pointer', flexShrink: 0,
            transition: 'all 0.15s',
          }}
        >
          {copied ? <CheckIcon /> : <CopyIcon />}
          {copied ? 'Copied!' : 'Copy'}
        </button>
      </div>
    </div>
  )
}

export function SmartRepliesPanel({ finalMessages }) {
  const { suggestions, isLoading, error } = useSmartReplies(finalMessages)

  return (
    <div style={{
      width: '288px', flexShrink: 0,
      display: 'flex', flexDirection: 'column',
      backgroundColor: '#E6F1FB',
      borderLeft: '1px solid #EAE5FF',
      overflow: 'hidden',
    }}>
      {/* Panel header */}
      <div style={{
        flexShrink: 0,
        padding: '9px 14px',
        borderBottom: '1px solid #EAE5FF',
        background: '#126C68',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
          <div style={{
            width: '24px', height: '24px', borderRadius: '8px',
            background: '#126C68',
            display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
            boxShadow: '0 2px 6px rgba(97,53,254,0.3)',
          }}>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none"
              stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M12 2 L13.5 9 L20 10 L13.5 11 L12 18 L10.5 11 L4 10 L10.5 9 Z" />
            </svg>
          </div>
          <span style={{ fontSize: '18px', fontWeight: '700', color: '#21383B' }}>Smart Replies</span>
        </div>
        <span style={{
          fontSize: '14px', fontWeight: '700', letterSpacing: '0.5px',
          color: '#126C68', backgroundColor: '#E6F1FB',
          border: '1px solid #D5E3EF',
          borderRadius: '20px', padding: '2px 8px',
          textTransform: 'uppercase',
        }}>AI · KB</span>
      </div>

      {/* Suggestion list */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '10px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
        {isLoading && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {[80, 60, 70].map((h, i) => (
              <div key={i} style={{
                height: `${h}px`, borderRadius: '8px',
                background: 'linear-gradient(90deg, #EAE5FF 0%, #E6F1FB 50%, #EAE5FF 100%)',
                backgroundSize: '200% 100%',
                animation: `shimmer 1.4s ease-in-out ${i * 150}ms infinite`,
              }} />
            ))}
          </div>
        )}

        {!isLoading && error && (
          <p style={{ fontSize: '17px', color: '#AA0808', padding: '8px 4px' }}>⚠ {error}</p>
        )}

        {!isLoading && !error && suggestions.length === 0 && (
          <div style={{
            flex: 1, display: 'flex', flexDirection: 'column',
            alignItems: 'center', justifyContent: 'center',
            minHeight: '140px', gap: '8px', padding: '24px 12px',
            textAlign: 'center',
          }}>
            <div style={{
              width: '36px', height: '36px', borderRadius: '50%',
              backgroundColor: '#E6F1FB',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none"
                stroke="#126C68" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
              </svg>
            </div>
            <p style={{ fontSize: '17px', fontWeight: '700', color: '#677D7E', margin: 0 }}>
              Ready to assist
            </p>
            <p style={{ fontSize: '16px', color: '#677D7E', margin: 0, lineHeight: '1.5' }}>
              AI suggestions will appear here as the conversation progresses
            </p>
          </div>
        )}

        {!isLoading && suggestions.map((s, i) => (
          <SuggestionCard key={i} suggestion={s} index={i} />
        ))}
      </div>

      {/* Footer */}
      <div style={{
        flexShrink: 0, padding: '6px 14px',
        borderTop: '1px solid #EAE5FF',
        backgroundColor: '#FFFFFF',
        display: 'flex', alignItems: 'center', gap: '5px',
      }}>
        <span style={{
          width: '5px', height: '5px', borderRadius: '50%',
          backgroundColor: '#30914C', flexShrink: 0,
        }} />
        <span style={{ fontSize: '15px', color: '#677D7E' }}>
          Powered by AI Agent Assist · Knowledge Base grounded
        </span>
      </div>
    </div>
  )
}
