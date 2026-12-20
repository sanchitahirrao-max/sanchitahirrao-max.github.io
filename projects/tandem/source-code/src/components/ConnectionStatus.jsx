const CONFIG = {
  live:     { label: 'Live',      dot: '#4ADE80', pulse: true  },
  starting: { label: 'Starting…', dot: '#93C5FD', pulse: true  },
  relay:    { label: 'Connected', dot: '#4ADE80', pulse: false },
  ready:    { label: 'Ready',     dot: 'rgba(255,255,255,0.5)', pulse: false },
  error:    { label: 'Error',     dot: '#FCA5A5', pulse: false },
}

export function ConnectionStatus({ status, captureStatus, isCapturing }) {
  let key = 'ready'
  if (captureStatus === 'starting')  key = 'starting'
  else if (isCapturing)              key = 'live'
  else if (captureStatus === 'error') key = 'error'
  else if (status === 'connected')   key = 'relay'

  const c = CONFIG[key]

  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: '5px',
      padding: '3px 10px', borderRadius: '20px',
      backgroundColor: 'rgba(255,255,255,0.15)',
      border: '1px solid rgba(255,255,255,0.2)',
      fontSize: '18px', fontWeight: '600',
      color: '#FFFFFF', whiteSpace: 'nowrap', lineHeight: '1.4',
    }}>
      <span style={{ position: 'relative', display: 'inline-flex', width: '7px', height: '7px', flexShrink: 0 }}>
        {c.pulse && (
          <span className="animate-ping" style={{
            position: 'absolute', inset: 0, borderRadius: '50%',
            backgroundColor: c.dot, opacity: 0.7,
          }} />
        )}
        <span style={{ position: 'relative', width: '7px', height: '7px', borderRadius: '50%', backgroundColor: c.dot }} />
      </span>
      {c.label}
    </span>
  )
}
