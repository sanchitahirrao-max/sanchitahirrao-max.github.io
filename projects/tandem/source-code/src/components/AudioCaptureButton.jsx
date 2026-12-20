import { TandemIcon } from './TandemIcon'

const MicIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/>
    <path d="M19 10v2a7 7 0 0 1-14 0v-2"/>
    <line x1="12" y1="19" x2="12" y2="22"/>
  </svg>
)

const PULSE_RING = {
  display: 'inline-block',
  width: '7px', height: '7px',
  borderRadius: '50%',
  backgroundColor: '#E90B0B',
  flexShrink: 0,
}

export function AudioCaptureButton({ captureStatus, captureError, onStart, onStop, onAddCustomerAudio }) {
  const isBrowserMic = captureStatus === 'active-browser-mic'
  const isActive   = captureStatus === 'active-full' || captureStatus === 'active-mic-only' || isBrowserMic
  const isMicOnly  = captureStatus === 'active-mic-only'
  const isStarting = captureStatus === 'starting'
  const isError    = captureStatus === 'error'

  if (isActive) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        {/* Recording indicator */}
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
          <span style={{ position: 'relative', display: 'inline-flex', width: '8px', height: '8px' }}>
            <span className="animate-ping" style={{ ...PULSE_RING, position: 'absolute', inset: 0, opacity: 0.6 }} />
            <span style={{ ...PULSE_RING, position: 'relative' }} />
          </span>
          <span style={{ fontSize: '18px', fontWeight: '700', color: '#AA0808' }}>
            {isBrowserMic ? 'Microphone live' : isMicOnly ? 'Agent only' : 'Live'}
          </span>
        </span>

        {/* Mic-only: show error if present, otherwise show Add customer audio button */}
        {isMicOnly && captureError && (
          <span
            title={captureError}
            style={{
              fontSize: '18px', color: '#AA0808', backgroundColor: '#FFEAF4',
              border: '1px solid #FFC1DF', borderRadius: '4px', padding: '2px 8px',
              cursor: 'help', maxWidth: '200px',
              overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
            }}
          >
            ⚠ {captureError}
          </span>
        )}
        {isMicOnly && !captureError && (
          <button
            onClick={onAddCustomerAudio}
            title="Click to add customer audio. In the dialog that opens, select the Customer Support Workspace browser tab and make sure 'Share audio' is checked before clicking Share."
            style={{
              fontSize: '18px', fontWeight: '600',
              color: '#B44F00', backgroundColor: '#FFF8D6',
              border: '1px solid #FFEA84',
              borderRadius: '4px', padding: '2px 8px',
              cursor: 'pointer',
              display: 'inline-flex', alignItems: 'center', gap: '4px',
            }}
            onMouseEnter={e => { e.currentTarget.style.backgroundColor = '#FFEFC6' }}
            onMouseLeave={e => { e.currentTarget.style.backgroundColor = '#FFF8D6' }}
          >
            <svg width="10" height="10" viewBox="0 0 24 24" fill="none"
              stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <circle cx="12" cy="12" r="10" />
              <line x1="12" y1="8" x2="12" y2="16" />
              <line x1="8" y1="12" x2="16" y2="12" />
            </svg>
            Add customer audio
          </button>
        )}

        {/* Stop button */}
        <button
          onClick={onStop}
          style={{
            display: 'inline-flex', alignItems: 'center', gap: '5px',
            padding: '4px 12px', borderRadius: '8px', border: '1px solid #FFC1DF',
            backgroundColor: '#FFEAF4', color: '#AA0808',
            fontSize: '19px', fontWeight: '700', cursor: 'pointer',
            lineHeight: '1.4',
          }}
          onMouseEnter={e => { e.currentTarget.style.backgroundColor = '#FFD6E9' }}
          onMouseLeave={e => { e.currentTarget.style.backgroundColor = '#FFEAF4' }}
        >
          <svg width="9" height="9" viewBox="0 0 9 9" aria-hidden>
            <rect x="0" y="0" width="9" height="9" rx="1" fill="#AA0808" />
          </svg>
          Stop
        </button>
      </div>
    )
  }

  if (isError) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        <span
          title={captureError ?? 'An error occurred. Click Retry to try again.'}
          style={{
            fontSize: '18px', fontWeight: '400',
            color: '#AA0808', backgroundColor: '#FFEAF4',
            border: '1px solid #FFC1DF',
            borderRadius: '4px', padding: '2px 8px',
            cursor: 'help',
            maxWidth: '260px',
            overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
          }}
        >
          ⚠ {captureError ?? 'Error — hover for details'}
        </span>
        <button
          onClick={onStart}
          style={{
            display: 'inline-flex', alignItems: 'center', gap: '6px',
            padding: '4px 12px', borderRadius: '8px',
            border: '1px solid #FFC1DF',
            backgroundColor: '#FFEAF4', color: '#AA0808',
            fontSize: '19px', fontWeight: '700', cursor: 'pointer',
            lineHeight: '1.4',
          }}
          onMouseEnter={e => { e.currentTarget.style.backgroundColor = '#FFD6E9' }}
          onMouseLeave={e => { e.currentTarget.style.backgroundColor = '#FFEAF4' }}
        >
          Retry
        </button>
      </div>
    )
  }

  const label    = isStarting ? 'Starting…' : 'Activate Listen Mode'
  const disabled = isStarting

  return (
    <button
      onClick={onStart}
      disabled={disabled}
      style={{
        display: 'inline-flex', alignItems: 'center', gap: '6px',
        padding: '5px 12px', borderRadius: '6px',
        border: 'none',
        background: disabled ? '#CCD8EA' : '#163A6F',
        color: '#FFFFFF',
        fontSize: '15px', fontWeight: '700',
        cursor: disabled ? 'not-allowed' : 'pointer',
        opacity: disabled ? 0.7 : 1,
        lineHeight: '1.4',
        transition: 'opacity .15s',
        boxShadow: disabled ? 'none' : '0 2px 8px rgba(22,58,111,0.12)',
      }}
      onMouseEnter={e => { if (!disabled) e.currentTarget.style.opacity = '0.85' }}
      onMouseLeave={e => { if (!disabled) e.currentTarget.style.opacity = '1' }}
    >
      <MicIcon />
      {label}
    </button>
  )
}
