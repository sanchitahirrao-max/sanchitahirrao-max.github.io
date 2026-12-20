import { useEffect, useState, useRef } from 'react'

function slugify(text) {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')
}

export default function KbPage() {
  const [html,    setHtml]    = useState('')
  const [loading, setLoading] = useState(true)
  const [error,   setError]   = useState(null)
  const contentRef = useRef(null)

  // Section from query string — e.g. ?section=2.2+Hub+LED+Status+Codes
  const section = new URLSearchParams(window.location.search).get('section') ?? ''

  useEffect(() => {
    fetch('/api/kb')
      .then(r => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json() })
      .then(data => { setHtml(data.html); setLoading(false) })
      .catch(e  => { setError(e.message); setLoading(false) })
  }, [])

  // After HTML renders, scroll to and highlight the cited heading
  useEffect(() => {
    if (!html || !section || !contentRef.current) return

    const headings = contentRef.current.querySelectorAll('h1, h2, h3')
    let target = null
    const needle = section.toLowerCase()

    for (const h of headings) {
      if (h.textContent.toLowerCase().includes(needle)) { target = h; break }
    }

    if (!target) {
      // Fallback: match by slug anchor
      const slug = slugify(section)
      target = contentRef.current.querySelector(`[id="${slug}"]`)
    }

    if (target) {
      setTimeout(() => {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' })
        target.classList.add('kb-highlight')
      }, 120)
    }
  }, [html, section])

  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh', backgroundColor: '#E8EEF8' }}>

      {/* Header */}
      <header style={{
        position: 'sticky', top: 0, zIndex: 10,
        height: '52px', flexShrink: 0,
        backgroundColor: '#FFFFFF',
        borderBottom: '1px solid #CCD8EA',
        boxShadow: '0 2px 4px rgba(34,54,73,.06)',
        display: 'flex', alignItems: 'center', gap: '12px',
        padding: '0 24px',
      }}>
        <div style={{
          width: '32px', height: '32px', borderRadius: '8px',
          backgroundColor: '#163A6F', flexShrink: 0,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none"
            stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
            <polyline points="14 2 14 8 20 8"/>
            <line x1="16" y1="13" x2="8" y2="13"/>
            <line x1="16" y1="17" x2="8" y2="17"/>
            <polyline points="10 9 9 9 8 9"/>
          </svg>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1px' }}>
          <span style={{ fontSize: '14px', fontWeight: '700', color: '#163A6F', lineHeight: 1.2 }}>
            AI Agent Assist Support Knowledge Base
          </span>
          <span style={{ fontSize: '11px', color: '#61718A' }}>support-guide.md</span>
        </div>
        {section && (
          <span style={{
            marginLeft: 'auto',
            fontSize: '11px', fontWeight: '600',
            color: '#163A6F', backgroundColor: '#E8EEF8',
            border: '1px solid #CCD8EA',
            borderRadius: '4px', padding: '3px 10px',
            maxWidth: '240px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
          }}>
            📄 {section}
          </span>
        )}
      </header>

      {/* Body */}
      <main style={{ flex: 1, maxWidth: '780px', width: '100%', margin: '0 auto', padding: '32px 24px' }}>
        {loading && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', paddingTop: '24px' }}>
            {[200, 160, 240, 180].map((w, i) => (
              <div key={i} style={{
                height: '16px', width: `${w}px`, maxWidth: '100%',
                backgroundColor: '#EAECEE', borderRadius: '4px',
                animation: `pulse 1.4s ease-in-out ${i * 150}ms infinite`,
              }} />
            ))}
          </div>
        )}

        {error && (
          <p style={{ color: '#AA0808', fontSize: '13px' }}>⚠ Could not load knowledge base: {error}</p>
        )}

        {!loading && !error && (
          <>
            <style>{`
              .kb-content h1 {
                font-size: 20px; font-weight: 700; color: #163A6F;
                margin: 32px 0 10px; padding-bottom: 6px;
                border-bottom: 2px solid #CCD8EA;
              }
              .kb-content h2 {
                font-size: 15px; font-weight: 700; color: #17243E;
                margin: 22px 0 8px;
              }
              .kb-content p {
                font-size: 14px; color: #17243E; line-height: 1.65;
                margin: 0 0 10px;
              }
              .kb-content strong { font-weight: 700; }
              .kb-content ul { margin: 0 0 10px; padding-left: 20px; }
              .kb-content li { font-size: 14px; color: #17243E; line-height: 1.65; margin-bottom: 4px; }

              /* Highlight the cited section heading */
              .kb-highlight {
                background: linear-gradient(90deg, #E8EEF8 0%, transparent 80%);
                border-radius: 4px;
                padding-left: 8px;
                margin-left: -8px;
                animation: kb-flash 2s ease-out forwards;
              }
              @keyframes kb-flash {
                0%   { background-color: #EDD9FF; }
                100% { background-color: transparent; }
              }
            `}</style>
            <div
              ref={contentRef}
              className="kb-content"
              dangerouslySetInnerHTML={{ __html: html }}
            />
          </>
        )}
      </main>
    </div>
  )
}
