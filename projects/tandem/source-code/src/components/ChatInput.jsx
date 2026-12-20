import { useState, useRef, useCallback, useEffect } from 'react'
import { TandemIcon } from './TandemIcon'

const CHAT_HISTORY_KEY = 'tandem-chat-history'

function SendIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <line x1="22" y1="2" x2="11" y2="13" />
      <polygon points="22 2 15 22 11 13 2 9 22 2" />
    </svg>
  )
}

function ChatMessage({ msg }) {
  const isUser = msg.role === 'user'
  return (
    <div style={{
      display: 'flex', justifyContent: isUser ? 'flex-end' : 'flex-start',
      gap: '8px', alignItems: 'flex-end',
      flexDirection: isUser ? 'row-reverse' : 'row',
    }}>
      {/* Avatar */}
      {!isUser && (
        <div style={{
          width: '28px', height: '28px', borderRadius: '50%', flexShrink: 0,
          background: '#163A6F',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          boxShadow: '0 1px 4px rgba(97,53,254,0.3)',
        }}>
          <TandemIcon size={14} color="#FFFFFF" filled />
        </div>
      )}

      <div style={{ maxWidth: '80%' }}>
        <div style={{
          fontSize: '10px', fontWeight: '700', marginBottom: '3px',
          color: isUser ? '#163A6F' : '#163A6F',
          textAlign: isUser ? 'right' : 'left',
          paddingLeft: '2px', paddingRight: '2px',
        }}>
          {isUser ? 'You' : 'AI Agent Assist'}
        </div>
        <div style={{
          backgroundColor: isUser ? '#163A6F' : '#FFFFFF',
          color: isUser ? '#FFFFFF' : '#17243E',
          borderRadius: isUser ? '12px 2px 12px 12px' : '2px 12px 12px 12px',
          border: isUser ? 'none' : '1px solid #EAE5FF',
          padding: '10px 14px',
          fontSize: '14px', lineHeight: '1.6',
          boxShadow: '0 1px 4px rgba(34,54,73,0.08)',
          fontStyle: msg.loading ? 'italic' : 'normal',
          color: msg.loading ? '#61718A' : (isUser ? '#FFFFFF' : '#17243E'),
        }}>
          {msg.loading ? (
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
              {[0, 150, 300].map(d => (
                <span key={d} style={{
                  width: '6px', height: '6px', borderRadius: '50%',
                  backgroundColor: '#9B6DFF', display: 'inline-block',
                  animation: 'bounce-dot 1s ease-in-out infinite',
                  animationDelay: `${d}ms`,
                }} />
              ))}
            </span>
          ) : msg.content}
        </div>
      </div>
    </div>
  )
}

export function ChatInput({ onAsk }) {
  const [open,    setOpen]    = useState(false)
  const [text,    setText]    = useState('')
  const [messages, setMessages] = useState([])
  const [loading, setLoading] = useState(false)
  const historyRef = useRef([])
  const inputRef   = useRef(null)
  const bottomRef  = useRef(null)

  useEffect(() => {
    if (open) {
      inputRef.current?.focus()
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
    }
  }, [open, messages.length])

  const send = useCallback(async () => {
    const q = text.trim()
    if (!q || loading) return
    setText('')

    const userMsg = { role: 'user', content: q, id: Date.now() }
    const loadingMsg = { role: 'assistant', content: '', loading: true, id: Date.now() + 1 }
    setMessages(prev => [...prev, userMsg, loadingMsg])

    try {
      const res = await fetch('/api/ask', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ question: q, history: historyRef.current }),
      })
      const data = await res.json()
      const answer = data.answer ?? data.error ?? 'No response.'

      historyRef.current = [
        ...historyRef.current,
        { role: 'user',      content: q },
        { role: 'assistant', content: answer },
      ].slice(-12)  // keep last 6 turns

      setMessages(prev => prev.map(m => m.loading ? { ...m, content: answer, loading: false } : m))
      onAsk?.({ question: q, answer })
    } catch {
      setMessages(prev => prev.map(m => m.loading
        ? { ...m, content: 'Could not reach AI Agent Assist. Check your connection.', loading: false }
        : m
      ))
    } finally {
      setLoading(false)
    }
  }, [text, loading, onAsk])

  const onKeyDown = useCallback((e) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() }
  }, [send])

  return (
    <div style={{ flexShrink: 0, backgroundColor: '#FFFFFF', borderTop: '1px solid #EAE5FF' }}>

      {/* Expandable chat history */}
      {open && (
        <div style={{
          height: '240px', overflowY: 'auto',
          padding: '12px',
          display: 'flex', flexDirection: 'column', gap: '10px',
          backgroundColor: '#F8F9FA',
          backgroundImage: 'radial-gradient(circle at 1px 1px, #E8ECF0 1px, transparent 0)',
          backgroundSize: '20px 20px',
        }}>
          {messages.length === 0 ? (
            <div style={{
              flex: 1, display: 'flex', flexDirection: 'column',
              alignItems: 'center', justifyContent: 'center', gap: '8px',
              color: '#61718A', textAlign: 'center',
            }}>
              <div style={{
                width: '40px', height: '40px', borderRadius: '12px',
                background: '#163A6F',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                boxShadow: '0 3px 10px rgba(97,53,254,0.25)',
              }}>
                <TandemIcon size={20} color="#FFFFFF" filled />
              </div>
              <p style={{ fontSize: '14px', fontWeight: '700', color: '#61718A', margin: 0 }}>Ask AI Agent Assist</p>
              <p style={{ fontSize: '13px', color: '#61718A', margin: 0, lineHeight: '1.5', maxWidth: '240px' }}>
                Ask anything about Smart Replies, the Knowledge Base, or product support
              </p>
            </div>
          ) : (
            messages.map(msg => <ChatMessage key={msg.id} msg={msg} />)
          )}
          <div ref={bottomRef} />
        </div>
      )}

      {/* Input bar */}
      <div style={{
        display: 'flex', alignItems: 'center', gap: '8px',
        padding: '10px 12px',
      }}>
        {/* Toggle button */}
        <button
          onClick={() => setOpen(o => !o)}
          title={open ? 'Collapse chat' : 'Ask AI Agent Assist'}
          style={{
            width: '36px', height: '36px', borderRadius: '10px', flexShrink: 0,
            background: open
              ? '#163A6F'
              : '#163A6F',
            border: 'none', cursor: 'pointer',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            boxShadow: '0 2px 8px rgba(97,53,254,0.3)',
            transition: 'transform 0.15s',
          }}
          onMouseEnter={e => { e.currentTarget.style.transform = 'scale(1.08)' }}
          onMouseLeave={e => { e.currentTarget.style.transform = 'scale(1)' }}
        >
          <TandemIcon size={18} color="#FFFFFF" filled />
        </button>

        {/* Text input */}
        <div style={{
          flex: 1, display: 'flex', alignItems: 'center',
          backgroundColor: '#F4F2FF',
          border: '1.5px solid #CCD8EA',
          borderRadius: '12px',
          padding: '0 12px',
          transition: 'border-color 0.15s',
        }}
          onFocus={() => {}} // handled on input below
        >
          <input
            ref={inputRef}
            value={text}
            onChange={e => setText(e.target.value)}
            onKeyDown={onKeyDown}
            onFocus={e => { e.currentTarget.parentNode.style.borderColor = '#163A6F'; setOpen(true) }}
            onBlur={e => { e.currentTarget.parentNode.style.borderColor = '#CCD8EA' }}
            placeholder="Ask AI Agent Assist anything about the KB or Smart Replies…"
            style={{
              flex: 1, border: 'none', outline: 'none',
              backgroundColor: 'transparent',
              fontSize: '15px', color: '#17243E',
              padding: '10px 0',
              lineHeight: '1.4',
            }}
          />
        </div>

        {/* Send button */}
        <button
          onClick={send}
          disabled={!text.trim() || loading}
          style={{
            width: '36px', height: '36px', borderRadius: '10px', flexShrink: 0,
            backgroundColor: text.trim() && !loading ? '#163A6F' : '#CCD8EA',
            border: 'none', cursor: text.trim() && !loading ? 'pointer' : 'not-allowed',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            color: text.trim() && !loading ? '#FFFFFF' : '#61718A',
            transition: 'background 0.15s, transform 0.1s',
          }}
          onMouseEnter={e => { if (text.trim()) e.currentTarget.style.transform = 'scale(1.08)' }}
          onMouseLeave={e => { e.currentTarget.style.transform = 'scale(1)' }}
        >
          <SendIcon />
        </button>
      </div>
    </div>
  )
}
