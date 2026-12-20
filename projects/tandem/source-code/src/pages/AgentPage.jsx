import { useState, useCallback, useRef } from 'react'
import { useVoiceAgent } from '../hooks/useVoiceAgent'

const STATE_CONFIG = {
  idle:      { label: 'Ready',      dot: '#677D7E', pulse: false, ring: '#D5E3EF' },
  starting:  { label: 'Starting…',  dot: '#126C68', pulse: true,  ring: '#D5E3EF' },
  listening: { label: 'Listening',  dot: '#30914C', pulse: true,  ring: '#DBEDA1' },
  thinking:  { label: 'Thinking…',  dot: '#126C68', pulse: true,  ring: '#ABC8E0' },
  speaking:  { label: 'Speaking',   dot: '#DD6100', pulse: true,  ring: '#FFEA84' },
  error:     { label: 'Error',      dot: '#E90B0B', pulse: false, ring: '#FFC1DF' },
}

function Avatar({ state }) {
  const c = STATE_CONFIG[state] ?? STATE_CONFIG.idle
  return (
    <div style={{ position: 'relative', width: '96px', height: '96px', flexShrink: 0 }}>
      {/* Pulsing ring */}
      {c.pulse && (
        <span style={{
          position: 'absolute', inset: '-6px',
          borderRadius: '50%', border: `2px solid ${c.ring}`,
          animation: 'ring-pulse 1.6s ease-out infinite',
          pointerEvents: 'none',
        }} />
      )}
      {/* Avatar circle */}
      <div style={{
        width: '96px', height: '96px', borderRadius: '50%',
        backgroundColor: '#126C68',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        boxShadow: `0 0 0 4px #E6F1FB`,
        position: 'relative',
      }}>
        <svg width="42" height="42" viewBox="0 0 24 24" fill="none"
          stroke="#FFFFFF" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/>
          <path d="M19 10v2a7 7 0 0 1-14 0v-2"/>
          <line x1="12" y1="19" x2="12" y2="22"/>
        </svg>
      </div>
      {/* State dot */}
      <span style={{
        position: 'absolute', bottom: '4px', right: '4px',
        width: '16px', height: '16px', borderRadius: '50%',
        backgroundColor: c.dot,
        border: '2px solid #FFFFFF',
      }} />
    </div>
  )
}

function Transcript({ entries }) {
  const bottomRef = useRef(null)
  return (
    <div style={{
      flex: 1, overflowY: 'auto', padding: '12px',
      display: 'flex', flexDirection: 'column', gap: '8px',
      backgroundColor: '#E6F1FB',
    }}>
      {entries.length === 0 ? (
        <div style={{
          flex: 1, display: 'flex', flexDirection: 'column',
          alignItems: 'center', justifyContent: 'center',
          minHeight: '100px', gap: '6px',
        }}>
          <p style={{ fontSize: '13px', color: '#677D7E', textAlign: 'center' }}>
            Press Start to connect to AI Agent Assist
          </p>
        </div>
      ) : (
        entries.map((e, i) => {
          const isAgent = e.role === 'agent'
          return (
            <div key={i} style={{ display: 'flex', justifyContent: isAgent ? 'flex-start' : 'flex-end' }}>
              <div style={{
                maxWidth: '82%',
                backgroundColor: isAgent ? '#E6F1FB' : '#E6F1FB',
                borderRadius: '8px',
                padding: '8px 12px',
                fontSize: '13px', lineHeight: '1.6',
                color: '#21383B',
                borderLeft:  isAgent ? '3px solid #126C68' : undefined,
                borderRight: !isAgent ? '3px solid #126C68' : undefined,
                boxShadow: '0 0 0.125rem 0 rgba(34,53,72,.1)',
                fontStyle: e.partial ? 'italic' : 'normal',
                opacity: e.partial ? 0.7 : 1,
              }}>
                <div style={{ fontSize: '10px', fontWeight: '700', marginBottom: '3px',
                  color: isAgent ? '#126C68' : '#126C68' }}>
                  {isAgent ? 'AI Agent Assist' : 'You'}
                </div>
                {e.text}
              </div>
            </div>
          )
        })
      )}
      <div ref={bottomRef} />
    </div>
  )
}

export default function AgentPage() {
  const [entries, setEntries] = useState([])
  const [agentState, setAgentState] = useState('idle')

  const addEntry = useCallback((role, text, partial = false) => {
    setEntries(prev => {
      // Update last entry if same role + partial
      if (partial && prev.length > 0 && prev[prev.length - 1].role === role && prev[prev.length - 1].partial) {
        const next = [...prev]
        next[next.length - 1] = { role, text, partial }
        return next
      }
      return [...prev, { role, text, partial }]
    })
  }, [])

  const onTranscript = useCallback((t) => {
    if (typeof t === 'string') return  // internal greet signal
    addEntry('user', t.text, !t.isFinal)
  }, [addEntry])

  const onAgentText = useCallback((text) => {
    addEntry('agent', text, false)
  }, [addEntry])

  const { state, error, start, stop } = useVoiceAgent({
    onTranscript,
    onAgentText,
    onStateChange: setAgentState,
  })

  const isActive = state !== 'idle' && state !== 'error'
  const sc = STATE_CONFIG[state] ?? STATE_CONFIG.idle

  return (
    <div style={{
      display: 'flex', flexDirection: 'column', height: '100vh',
      backgroundColor: '#E6F1FB', overflow: 'hidden',
      fontFamily: "'Helvetica Neue', Arial, sans-serif",
    }}>
      <style>{`
        @keyframes ring-pulse {
          0%   { transform: scale(1);    opacity: .8; }
          100% { transform: scale(1.35); opacity: 0;  }
        }
        @keyframes wave {
          0%, 100% { transform: scaleY(0.4); }
          50%       { transform: scaleY(1.0); }
        }
      `}</style>

      {/* Shell bar */}
      <header style={{
        height: '52px', flexShrink: 0,
        backgroundColor: '#FFFFFF',
        borderBottom: '1px solid #D5E3EF',
        boxShadow: '0 2px 2px 0 rgba(34,54,73,.05)',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '0 16px',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div style={{
            width: '32px', height: '32px', borderRadius: '8px',
            backgroundColor: '#126C68',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none"
              stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/>
              <path d="M19 10v2a7 7 0 0 1-14 0v-2"/>
              <line x1="12" y1="19" x2="12" y2="22"/>
            </svg>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1px' }}>
            <span style={{ fontSize: '14px', fontWeight: '700', color: '#126C68' }}>AI Agent Assist</span>
            <span style={{ fontSize: '11px', color: '#677D7E' }}>AI Voice Agent · Customer Support Workspace</span>
          </div>
        </div>

        {/* Status badge */}
        <span style={{
          display: 'inline-flex', alignItems: 'center', gap: '6px',
          padding: '3px 10px', borderRadius: '999px',
          border: `1px solid ${sc.ring}`,
          backgroundColor: '#FFFFFF',
          fontSize: '12px', color: '#677D7E',
        }}>
          <span style={{
            width: '7px', height: '7px', borderRadius: '50%',
            backgroundColor: sc.dot,
            ...(sc.pulse ? { animation: 'ring-pulse .8s ease-out infinite' } : {}),
          }} />
          {sc.label}
        </span>
      </header>

      {/* Avatar + waveform area */}
      <div style={{
        flexShrink: 0,
        backgroundColor: '#FFFFFF',
        borderBottom: '1px solid #D5E3EF',
        padding: '20px 16px',
        display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '16px',
      }}>
        <Avatar state={state} />

        {/* Sound wave bars (visible when listening or speaking) */}
        {(state === 'listening' || state === 'speaking') && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '3px', height: '24px' }}>
            {[0, 60, 120, 180, 240, 300, 360].map((delay, i) => (
              <span key={i} style={{
                width: '3px', borderRadius: '2px',
                backgroundColor: state === 'listening' ? '#30914C' : '#126C68',
                animation: `wave 1s ease-in-out ${delay}ms infinite`,
                height: '100%',
              }} />
            ))}
          </div>
        )}

        {/* CTA text */}
        <p style={{ fontSize: '13px', color: '#677D7E', textAlign: 'center', margin: 0 }}>
          {state === 'idle'      && 'Press Start to talk to AI Agent Assist'}
          {state === 'starting'  && 'Connecting…'}
          {state === 'listening' && 'Listening — speak now'}
          {state === 'thinking'  && 'AI Agent Assist is thinking…'}
          {state === 'speaking'  && 'AI Agent Assist is speaking — you can interrupt at any time'}
          {state === 'error'     && (error || 'Something went wrong')}
        </p>

        {/* Start / Stop button */}
        <button
          onClick={isActive ? stop : start}
          style={{
            display: 'inline-flex', alignItems: 'center', gap: '8px',
            padding: '8px 28px', borderRadius: '8px',
            backgroundColor: isActive ? '#FFEAF4' : '#126C68',
            border: `1px solid ${isActive ? '#FFC1DF' : '#4B22D4'}`,
            color: isActive ? '#AA0808' : '#FFFFFF',
            fontSize: '13px', fontWeight: '700', cursor: 'pointer',
            transition: 'background .15s',
          }}
          onMouseEnter={e => {
            e.currentTarget.style.backgroundColor = isActive ? '#FFD6E9' : '#4B22D4'
          }}
          onMouseLeave={e => {
            e.currentTarget.style.backgroundColor = isActive ? '#FFEAF4' : '#126C68'
          }}
        >
          {isActive ? (
            <>
              <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden>
                <rect x="0" y="0" width="10" height="10" rx="1" fill="#AA0808"/>
              </svg>
              End Call
            </>
          ) : (
            <>
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none"
                stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/>
                <path d="M19 10v2a7 7 0 0 1-14 0v-2"/>
                <line x1="12" y1="19" x2="12" y2="22"/>
              </svg>
              Start
            </>
          )}
        </button>
      </div>

      {/* Conversation transcript */}
      <Transcript entries={entries} />
    </div>
  )
}
