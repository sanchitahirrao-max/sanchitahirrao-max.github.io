import { useState, useRef, useCallback, useEffect } from 'react'
import { useSmartReplies } from '../hooks/useSmartReplies'
import { useCases } from '../hooks/useCases'
import { TandemIcon } from './TandemIcon'

/* ─────────────────────────────────────────────────────────────
   SHARED ICONS
───────────────────────────────────────────────────────────── */
function SendIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <line x1="22" y1="2" x2="11" y2="13" />
      <polygon points="22 2 15 22 11 13 2 9 22 2" />
    </svg>
  )
}

function CopyIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="9" y="9" width="13" height="13" rx="2" />
      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
    </svg>
  )
}

function CheckIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="20 6 9 17 4 12" />
    </svg>
  )
}


const PRIORITY_COLORS = {
  '02': { color: '#BB0000', bg: '#FEECEB', border: '#F9BDBC' },
  '03': { color: '#DD6100', bg: '#FFF4E5', border: '#FFCB8A' },
  High:     { color: '#BB0000', bg: '#FEECEB', border: '#F9BDBC' },
  Medium:   { color: '#DD6100', bg: '#FFF4E5', border: '#FFCB8A' },
  Normal:   { color: '#DD6100', bg: '#FFF4E5', border: '#FFCB8A' },
  Low:      { color: '#107E3E', bg: '#F1FAF2', border: '#8BB552' },
  Critical: { color: '#FFFFFF', bg: '#BB0000', border: '#BB0000' },
}

const ACTION_TYPE_CONFIG = {
  escalate:          { icon: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path fillRule="evenodd" clipRule="evenodd" d="M12 2.5L2 21.5H22L12 2.5ZM11 10H13V15H11V10ZM11 16H13V18H11V16Z" fill="currentColor"/></svg>, color: '#DD6100', bg: '#FFF4E5', border: '#FFCB8A' },
  create_ticket:     { icon: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M13 5.14286C13 4.51168 12.5523 4 12 4C11.4477 4 11 4.51168 11 5.14286V11H5.14286C4.51168 11 4 11.4477 4 12C4 12.5523 4.51168 13 5.14286 13H11V18.8571C11 19.4883 11.4477 20 12 20C12.5523 20 13 19.4883 13 18.8571V13H18.8571C19.4883 13 20 12.5523 20 12C20 11.4477 19.4883 11 18.8571 11H13V5.14286Z" fill="currentColor"/></svg>, color: '#126C68', bg: '#E6F1FB', border: '#D5E3EF' },
  create_case:       { icon: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M13 5.14286C13 4.51168 12.5523 4 12 4C11.4477 4 11 4.51168 11 5.14286V11H5.14286C4.51168 11 4 11.4477 4 12C4 12.5523 4.51168 13 5.14286 13H11V18.8571C11 19.4883 11.4477 20 12 20C12.5523 20 13 19.4883 13 18.8571V13H18.8571C19.4883 13 20 12.5523 20 12C20 11.4477 19.4883 11 18.8571 11H13V5.14286Z" fill="currentColor"/></svg>, color: '#126C68', bg: '#E6F1FB', border: '#D5E3EF' },
  send_email:        { icon: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M5 4C3.34315 4 2 5.34315 2 7V17C2 18.6569 3.34315 20 5 20H19C20.6569 20 22 18.6569 22 17V7C22 5.34315 20.6569 4 19 4H5ZM4.49985 6.13387C4.64697 6.04873 4.81779 6 5 6H19C19.1822 6 19.353 6.04873 19.5002 6.13387C19.49 6.13972 19.48 6.14576 19.47 6.152L12.53 10.4895C12.2057 10.6922 11.7943 10.6922 11.47 10.4895L4.53 6.152C4.52002 6.14576 4.50996 6.13972 4.49985 6.13387ZM4 8.17925V17C4 17.5523 4.44772 18 5 18H19C19.5523 18 20 17.5523 20 17V8.17925L13.59 12.1855C12.6172 12.7935 11.3828 12.7935 10.41 12.1855L4 8.17925Z" fill="currentColor"/></svg>, color: '#107E3E', bg: '#F1FAF2', border: '#8BB552' },
  schedule_callback: { icon: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M7.6924 3C6.52679 3 5.58469 3.24302 4.84662 3.69607C4.10255 4.14911 3.6375 4.77468 3.36297 5.41224C2.83792 6.63186 3.00294 7.90549 3.12145 8.36903C4.6966 14.4881 9.51208 19.3036 15.6312 20.8773C16.0932 20.9973 17.3669 21.1623 18.5865 20.6373C19.224 20.3627 19.8496 19.8977 20.3057 19.1536C20.7572 18.4155 21.0017 17.4719 21.0017 16.3063V15.5247C21.0017 14.3621 20.3447 13.2985 19.3036 12.778L18.1709 12.2124C16.8133 11.5328 15.1946 11.9544 14.3246 13.1365C14.137 13.075 13.924 12.982 13.6915 12.853C13.2115 12.586 12.7104 12.1974 12.2544 11.7429C11.7983 11.2883 11.4128 10.7858 11.1457 10.3057C11.0167 10.0732 10.9237 9.86018 10.8622 9.67266C12.0443 8.80408 12.4644 7.18542 11.7863 5.82778L11.2208 4.69817C10.7002 3.65707 9.6366 3 8.47398 3H7.6924Z" fill="currentColor"/></svg>, color: '#126C68', bg: '#E6F1FB', border: '#D5E3EF' },
  transfer:          { icon: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M5.69229 5C4.52675 5 3.58421 5.24442 2.84653 5.69669C2.10228 6.153 1.637 6.77797 1.36274 7.41536C0.838119 8.63459 1.00267 9.90776 1.12185 10.3711C2.6958 16.4896 7.51067 21.3043 13.6294 22.8779C14.0922 22.997 15.3653 23.1623 16.5846 22.6377C17.2221 22.3634 17.8469 21.8981 18.3031 21.1537C18.7552 20.4159 18.9995 19.4731 18.9995 18.3072V17.5252C18.9995 16.3621 18.3423 15.2987 17.3019 14.7785L16.1702 14.2127C14.8132 13.5341 13.194 13.9547 12.3246 15.1369C12.1368 15.0752 11.9246 14.9824 11.6918 14.853C11.2116 14.586 10.7106 14.1994 10.2549 13.7434C9.79942 13.2876 9.413 12.7861 9.14624 12.3058C9.01686 12.0728 8.92422 11.8604 8.86249 11.6723C10.044 10.803 10.4643 9.18421 9.78591 7.82737L9.22097 6.69755C8.70078 5.65718 7.63744 5 6.47427 5H5.69229Z" fill="currentColor"/><path d="M13.4318 9.7453C13.5695 9.55621 13.7874 9.46166 14.0856 9.46166H20.0063L18.8708 8.29162C18.6872 8.10252 18.5955 7.88978 18.5955 7.65341C18.5955 7.3934 18.6872 7.18067 18.8708 7.01521C19.0313 6.82611 19.2378 6.73156 19.4901 6.73156C19.7195 6.73156 19.926 6.82611 20.1095 7.01521L22.7591 9.70985C22.9197 9.87531 23 10.0999 23 10.3835C23 10.6435 22.9197 10.8563 22.7591 11.0217L20.1095 13.7164C19.9489 13.9055 19.7425 14 19.4901 14C19.2378 14 19.0313 13.9173 18.8708 13.7518C18.6872 13.5627 18.5955 13.3382 18.5955 13.0781C18.5955 12.8418 18.6872 12.629 18.8708 12.4399L20.0063 11.2699H14.0856C13.7874 11.2699 13.5695 11.1754 13.4318 10.9863C13.2942 10.7972 13.2254 10.5962 13.2254 10.3835C13.2254 10.1471 13.2942 9.9344 13.4318 9.7453Z" fill="currentColor"/></svg>, color: '#126C68', bg: '#E6F1FB', border: '#D5E3EF' },
  lookup:            { icon: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path fillRule="evenodd" clipRule="evenodd" d="M10.8889 2C5.97969 2 2 5.97969 2 10.8889C2 15.7981 5.97969 19.7778 10.8889 19.7778C12.943 19.7778 14.8344 19.081 16.3396 17.911L20.1032 21.6746C20.5371 22.1085 21.2407 22.1085 21.6746 21.6746C22.1085 21.2407 22.1085 20.5371 21.6746 20.1032L17.911 16.3396C19.081 14.8344 19.7778 12.943 19.7778 10.8889C19.7778 5.97969 15.7981 2 10.8889 2ZM4.22223 10.8889C4.22223 7.207 7.207 4.22223 10.8889 4.22223C14.5708 4.22223 17.5556 7.207 17.5556 10.8889C17.5556 14.5708 14.5708 17.5556 10.8889 17.5556C7.207 17.5556 4.22223 14.5708 4.22223 10.8889Z" fill="currentColor"/></svg>, color: '#677D7E', bg: '#F4F5F7', border: '#D9D9D9' },
  other:             { icon: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M20.722 6.11752L17.8796 3.27518C17.6068 3.00658 17.2003 2.92558 16.845 3.07196C16.4897 3.21834 16.2595 3.56368 16.2595 3.9474V5.84182C13.1201 5.84182 10.5748 8.38713 10.5748 11.5265V16.2632C10.5748 16.7877 10.9983 17.2112 11.5227 17.2112C12.0472 17.2112 12.4707 16.7862 12.4707 16.2632V11.5265C12.4707 9.43311 14.1675 7.73623 16.2609 7.73623V9.63065C16.2609 10.0144 16.4912 10.3597 16.8464 10.5061C17.2017 10.6525 17.6082 10.5715 17.8796 10.3L20.722 7.45768C21.0915 7.08676 21.0915 6.48703 20.722 6.11752Z" fill="currentColor"/><path d="M10.5819 4.8925C10.5819 4.36809 10.157 3.94458 9.63402 3.94458H5.84234C4.27195 3.946 3 5.21795 3 6.78834V18.1577C3 19.7281 4.27195 21 5.84234 21H17.2145C18.7849 21 20.0569 19.7281 20.0569 18.1577V14.3674C20.0569 13.843 19.6334 13.4195 19.1089 13.4195C18.5845 13.4195 18.161 13.8444 18.161 14.3674V18.1577C18.161 18.6821 17.7361 19.1056 17.2131 19.1056H5.84092C5.3165 19.1056 4.893 18.6807 4.893 18.1577V6.78834C4.893 6.26393 5.31793 5.84042 5.84092 5.84042H9.63402C10.157 5.84042 10.5819 5.41691 10.5819 4.8925Z" fill="currentColor"/></svg>, color: '#126C68', bg: '#E6F1FB', border: '#D5E3EF' },
}

function ActionCard({ action, index, onCreateCase, onDismiss }) {
  const cfg = ACTION_TYPE_CONFIG[action.type] ?? ACTION_TYPE_CONFIG.other
  const font = 'Arial, Helvetica, sans-serif'
  const isCreateCase  = action.type === 'create_case'
  const isSendEmail   = action.type === 'send_email'

  return (
    <div style={{
      backgroundColor: '#FFFFFF',
      borderRadius: '8px',
      boxShadow: '0 2px 8px rgba(33,56,59,0.25)',
      padding: '12px 16px',
      display: 'flex', alignItems: 'flex-start', gap: '12px',
      animation: 'fadeSlideIn 0.22s ease both',
      animationDelay: `${index * 60}ms`,
    }}>
      <span style={{ fontSize: '20px', marginTop: '2px', flexShrink: 0, color: cfg.color, display: 'inline-flex', alignItems: 'center' }}>{cfg.icon}</span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <p style={{ fontSize: '14px', fontWeight: '700', color: '#21383B', margin: '0 0 2px', fontFamily: font, lineHeight: '24px' }}>{action.label}</p>
        {action.description && (
          <p style={{ fontSize: '14px', fontWeight: '400', color: '#677D7E', margin: '0 0 8px', lineHeight: '24px', fontFamily: font }}>
            {action.description}
          </p>
        )}
        {isCreateCase && onCreateCase && (
          <div style={{ display: 'flex', gap: '8px', marginTop: '4px' }}>
            <button
              onClick={onCreateCase}
              style={{
                padding: '5px 16px', borderRadius: '6px', border: 'none',
                background: '#126C68',
                color: '#FFFFFF', fontSize: '13px', fontWeight: '700',
                fontFamily: font, cursor: 'pointer',
              }}
            >Yes, Create Case</button>
            <button
              onClick={onDismiss}
              style={{
                padding: '5px 16px', borderRadius: '6px',
                border: '1px solid #D5E3EF',
                backgroundColor: '#FFFFFF', color: '#677D7E',
                fontSize: '13px', fontWeight: '700',
                fontFamily: font, cursor: 'pointer',
              }}
            >No</button>
          </div>
        )}
        {isSendEmail && (
          <button
            onClick={() => { window.location.href = 'mailto:' }}
            style={{
              marginTop: '4px', padding: '5px 16px', borderRadius: '6px', border: 'none',
              background: '#126C68',
              color: '#FFFFFF', fontSize: '13px', fontWeight: '700',
              fontFamily: font, cursor: 'pointer',
            }}
          >Open Email</button>
        )}
      </div>
    </div>
  )
}


function SuggestionCard({ suggestion }) {
  const [copied, setCopied] = useState(false)
  const [copyError, setCopyError] = useState('')
  return <article className="tandem-reply-card"><p className="tandem-eyebrow">Suggested reply</p><p className="tandem-reply-text">“{suggestion.text}”</p><div className="tandem-reply-footer">{suggestion.source && <a href={suggestion.kbUrl || '/kb.html?section=' + encodeURIComponent(suggestion.source)} target="_blank" rel="noopener noreferrer">{suggestion.source} ↗</a>}<button className="tandem-button" onClick={async () => { try { await navigator.clipboard.writeText(suggestion.text); setCopied(true); setCopyError(''); setTimeout(() => setCopied(false), 2000) } catch { setCopyError('Select and copy the reply text above.') } }}>{copied ? 'Copied ✓' : 'Copy reply'}</button></div>{copyError && <p role="status">{copyError}</p>}</article>
}

/* ─────────────────────────────────────────────────────────────
   SHARED: PANEL BACK HEADER
───────────────────────────────────────────────────────────── */
function PanelHeader({ icon, title, badge, onBack }) {
  return (
    <div style={{
      display: 'flex', alignItems: 'center', gap: '8px',
      padding: '10px 12px',
      borderBottom: '1px solid #E6F1FB',
      backgroundColor: '#FFFFFF', flexShrink: 0,
    }}>
      {onBack && (
        <>
          <button
            onClick={onBack}
            style={{
              display: 'inline-flex', alignItems: 'center', gap: '4px',
              fontSize: '16px', fontWeight: '600', color: '#126C68',
              background: 'none', border: 'none', cursor: 'pointer', padding: '2px 0',
            }}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="15 18 9 12 15 6"/>
            </svg>
            Back
          </button>
          <span style={{ width: '1px', height: '14px', backgroundColor: '#D5E3EF' }} />
        </>
      )}
      <span style={{ fontSize: '17px' }}>{icon}</span>
      <span style={{ fontSize: '17px', fontWeight: '700', color: '#21383B' }}>{title}</span>
      {badge && (
        <span style={{
          marginLeft: 'auto', fontSize: '14px', fontWeight: '700',
          color: '#126C68', backgroundColor: '#E6F1FB',
          border: '1px solid #D5E3EF', borderRadius: '20px', padding: '1px 8px',
        }}>{badge}</span>
      )}
    </div>
  )
}

/* ─────────────────────────────────────────────────────────────
   CREATE CASE PANEL (inline, replaces tab content)
───────────────────────────────────────────────────────────── */
function CreateCasePanel({ liveMessages, onBack, onCreateInWorkspace, isCaseMutating, caseError, knownAccounts = [], prefillContext = {} }) {
  const [fields, setFields] = useState({
    title: '',
    description: '',
    priority: '02',
    caseType: 'Support Request',
    category: 'Technical Issue',
    accountId: prefillContext.accountId ?? '',
    customerContact: '',
    contactName: '',
    accountName: prefillContext.accountName ?? '',
  })
  const [loading,   setLoading]   = useState(false)
  const [error,     setError]     = useState(null)
  const [copied,    setCopied]    = useState(false)
  const [prefilled, setPrefilled] = useState(false)

  useEffect(() => {
    const cd = {
      title:           'Damaged Delivery — Reagent Kits (Order ORD1234)',
      description:     'Customer reported damaged parcel on delivery. Box crushed, reagent kits broken inside. Customer has photos of damage and original packaging. Priority handling requested — medical supplies urgently needed in lab.',
      priority:        '02',
      category:        'Delivery Issue',
      accountName:     'Acme Labs',
      contactName:     'Dennis Moore',
      customerContact: 'Dennis Moore',
    }
    setFields(prev => ({
      ...prev,
      title:           prev.title           || cd.title,
      description:     prev.description     || cd.description,
      priority:        prev.priority        || cd.priority,
      category:        prev.category        || cd.category,
      customerContact: prev.customerContact || cd.customerContact,
      contactName:     prev.contactName     || cd.contactName,
      accountName:     prev.accountName     || cd.accountName,
    }))
    setPrefilled(true)
  }, [])

  const set = (k, v) => setFields(p => ({ ...p, [k]: v }))

  const handleCopy = () => {
    const text = [
      `Title: ${fields.title}`,
      `Case Type: ${fields.caseType}`,
      `Category: ${fields.category}`,
      `Priority: ${fields.priority}`,
      fields.accountId       ? `Customer: ${fields.accountId}`      : '',
      fields.customerContact ? `Contact: ${fields.customerContact}` : '',
      `\nDescription:\n${fields.description}`,
    ].filter(Boolean).join('\n')
    navigator.clipboard.writeText(text).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000) })
  }

  const font = 'Arial, Helvetica, sans-serif'
  const fieldRow = { padding: '4px 16px', display: 'flex', flexDirection: 'column', gap: '4px' }
  const labelStyle = { fontSize: '14px', fontWeight: '700', color: '#677D7E', fontFamily: font, lineHeight: '24px' }
  const selectArrow = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%23556B82' stroke-width='2.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='6 9 12 15 18 9'/%3E%3C/svg%3E")`
  const inputStyle = {
    width: '100%', boxSizing: 'border-box',
    fontSize: '14px', fontWeight: '400', color: '#21383B',
    fontFamily: font, lineHeight: '24px',
    padding: '7px 12px', height: '40px',
    backgroundColor: '#FFFFFF',
    borderTop: '1px solid #D5E3EF',
    borderLeft: '1px solid #D5E3EF',
    borderRight: '1px solid #D5E3EF',
    borderBottom: '1px solid #677D7E',
    borderRadius: '4px',
    outline: 'none',
  }
  const selectStyle = {
    ...inputStyle,
    appearance: 'none', WebkitAppearance: 'none',
    paddingRight: '36px',
    backgroundImage: selectArrow,
    backgroundRepeat: 'no-repeat',
    backgroundPosition: 'right 12px center',
    cursor: 'pointer',
  }
  const onFocus = e => { e.currentTarget.style.borderBottomColor = '#126C68' }
  const onBlur  = e => { e.currentTarget.style.borderBottomColor = '#677D7E' }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
      <div style={{ flex: 1, minHeight: 0, overflowY: 'auto' }}>
        {loading && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', margin: '8px 12px', padding: '7px 10px', backgroundColor: '#E6F1FB', border: '1px solid #D5E3EF', borderRadius: '3px' }}>
            {[0,150,300].map(d => <span key={d} style={{ width:'5px', height:'5px', borderRadius:'50%', backgroundColor:'#126C68', display:'inline-block', animation:'bounce-dot 1s ease-in-out infinite', animationDelay:`${d}ms` }} />)}
            <span style={{ fontSize: '16px', color: '#21383B', fontFamily: 'Arial, Helvetica, sans-serif' }}>Extracting from transcript…</span>
          </div>
        )}
        {error && <div style={{ margin: '8px 12px', padding: '6px 10px', backgroundColor: '#FEECEB', border: '1px solid #F9BDBC', borderRadius: '3px' }}><p style={{ fontSize: '16px', color: '#BB0000', margin: 0 }}>⚠ {error}</p></div>}

        <div style={fieldRow}>
          <label style={labelStyle}>Case Title</label>
          <input value={fields.title} onChange={e => set('title', e.target.value)} placeholder="Brief description of the issue" style={inputStyle} onFocus={onFocus} onBlur={onBlur} />
        </div>

        <div style={fieldRow}>
          <label style={labelStyle}>Case Type</label>
          <select value={fields.caseType} onChange={e => set('caseType', e.target.value)} style={selectStyle} onFocus={onFocus} onBlur={onBlur}>
            {[
              { value: 'Support Request', label: 'Case' },
              { value: 'Troubleshooting',  label: 'Troubleshooting Case' },
              { value: 'Return Request', label: 'Returns Process' },
              { value: 'Account Request', label: 'Template Management' },
              { value: 'General Inquiry', label: "General Inquiry" },
            ].map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
          </select>
        </div>

        <div style={fieldRow}>
          <label style={labelStyle}>Category</label>
          <select value={fields.category} onChange={e => set('category', e.target.value)} style={selectStyle} onFocus={onFocus} onBlur={onBlur}>
            {['Delivery Issue','Technical Issue','Billing','Returns','Account','Product Info','Other'].map(c => <option key={c}>{c}</option>)}
          </select>
        </div>

        <div style={fieldRow}>
          <label style={labelStyle}>Priority</label>
          <select value={fields.priority} onChange={e => set('priority', e.target.value)} style={{ ...selectStyle, fontWeight: '700', color: (PRIORITY_COLORS[fields.priority] ?? PRIORITY_COLORS['03']).color }} onFocus={onFocus} onBlur={onBlur}>
            <option value="02">High</option>
            <option value="03">Normal</option>
          </select>
        </div>

        <div style={fieldRow}>
          <label style={labelStyle}>Account Name</label>
          <input value={fields.accountName} onChange={e => set('accountName', e.target.value)} placeholder="e.g. Acme Labs Bio inc." style={inputStyle} onFocus={onFocus} onBlur={onBlur} />
        </div>

        <div style={fieldRow}>
          <label style={labelStyle}>Account ID</label>
          {knownAccounts.length > 0
            ? <select value={fields.accountId} onChange={e => set('accountId', e.target.value)} style={selectStyle} onFocus={onFocus} onBlur={onBlur}>
                <option value="">— Select account —</option>
                {knownAccounts.map(a => <option key={a.id} value={a.id}>{a.name}{a.displayId ? ` (${a.displayId})` : ''}</option>)}
              </select>
            : <input value={fields.accountId} onChange={e => set('accountId', e.target.value)} placeholder="Account UUID (optional)" style={inputStyle} onFocus={onFocus} onBlur={onBlur} />
          }
        </div>

        <div style={fieldRow}>
          <label style={labelStyle}>Contact Name</label>
          <input value={fields.contactName} onChange={e => set('contactName', e.target.value)} placeholder="e.g. Dennis Moore" style={inputStyle} onFocus={onFocus} onBlur={onBlur} />
        </div>

        <div style={fieldRow}>
          <label style={labelStyle}>Contact Email / Phone</label>
          <input value={fields.customerContact} onChange={e => set('customerContact', e.target.value)} placeholder="Phone or email" style={inputStyle} onFocus={onFocus} onBlur={onBlur} />
        </div>

        <div style={fieldRow}>
          <label style={labelStyle}>Description</label>
          <textarea value={fields.description} onChange={e => set('description', e.target.value)} placeholder="Describe the customer's issue…" rows={7}
            style={{ ...inputStyle, height: 'auto', resize: 'vertical', lineHeight: '1.5' }} onFocus={onFocus} onBlur={onBlur} />
        </div>
      </div>

      <div style={{ flexShrink: 0, padding: '6px 12px', borderTop: '1px solid #D5E3EF', display: 'flex', flexDirection: 'column', gap: '4px' }}>
        {caseError && <p style={{ fontSize: '13px', color: '#BB0000', margin: 0 }}>⚠ {caseError}</p>}
        <div style={{ display: 'flex', gap: '8px' }}>
          <button onClick={handleCopy} style={{
            flex: 1, height: '40px', padding: '8px 16px',
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px',
            fontSize: '14px', fontWeight: '700', color: '#126C68',
            backgroundColor: 'transparent',
            border: 'none', borderRadius: '8px', cursor: 'pointer',
            fontFamily: 'Arial, Helvetica, sans-serif',
            transition: 'background 0.15s',
          }}
            onMouseEnter={e => { e.currentTarget.style.backgroundColor = '#EAECEE'; e.currentTarget.style.border = '1px solid #D5E3EF' }}
            onMouseLeave={e => { e.currentTarget.style.backgroundColor = 'transparent'; e.currentTarget.style.border = 'none' }}
          >
            {copied ? '✓ Copied' : 'Copy Details'}
          </button>
          {onCreateInWorkspace && (
            <button
              onClick={() => {
                const selectedAccount = knownAccounts.find(a => a.id === fields.accountId)
                onCreateInWorkspace({
                  subject:     fields.title,
                  caseType:    fields.caseType,
                  account:     selectedAccount
                    ? { id: selectedAccount.id, displayId: selectedAccount.displayId }
                    : fields.accountId
                    ? { id: fields.accountId, name: fields.accountName }
                    : fields.accountName
                    ? { name: fields.accountName }
                    : undefined,
                  priority:    fields.priority,
                  description: [
                    fields.contactName    ? `Contact: ${fields.contactName}`       : '',
                    fields.customerContact ? `Phone/Email: ${fields.customerContact}` : '',
                    fields.description,
                  ].filter(Boolean).join('\n'),
                })
              }}
              disabled={isCaseMutating || !fields.title}
              style={{
                flex: 1, height: '40px', padding: '8px 16px',
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px',
                fontSize: '14px', fontWeight: '700',
                fontFamily: 'Arial, Helvetica, sans-serif',
                borderRadius: '8px', cursor: isCaseMutating || !fields.title ? 'not-allowed' : 'pointer',
                transition: 'background 0.15s',
                ...(isCaseMutating || !fields.title
                  ? {
                      color: '#677D7E',
                      backgroundColor: '#FFFFFF',
                      borderTop: '1px solid #D5E3EF',
                      borderLeft: '1px solid #D5E3EF',
                      borderRight: '1px solid #D5E3EF',
                      borderBottom: '1px solid #677D7E',
                      opacity: 0.5,
                    }
                  : {
                      color: '#FFFFFF',
                      backgroundColor: '#126C68',
                      border: 'none',
                      opacity: 1,
                    }
                ),
              }}
              onMouseEnter={e => { if (!isCaseMutating && fields.title) e.currentTarget.style.backgroundColor = '#126C68' }}
              onMouseLeave={e => { if (!isCaseMutating && fields.title) e.currentTarget.style.backgroundColor = '#126C68' }}
            >
              {isCaseMutating
                ? <><span style={{ width:'12px',height:'12px',border:'2px solid rgba(255,255,255,0.4)',borderTopColor:'#FFF',borderRadius:'50%',animation:'spin 0.7s linear infinite',display:'inline-block' }} /> Saving…</>
                : 'Create in application'}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

/* ─────────────────────────────────────────────────────────────
   CALL SUMMARY PANEL (inline, replaces tab content)
───────────────────────────────────────────────────────────── */
function CallSummaryPanel({ liveMessages, allMessages, onBack }) {
  const [source,    setSource]    = useState('live')
  const [rawText,   setRawText]   = useState('')
  const [fileName,  setFileName]  = useState(null)
  const [isDragging,setIsDragging]= useState(false)
  const [summary,   setSummary]   = useState(null)
  const [loading,   setLoading]   = useState(false)
  const [error,     setError]     = useState(null)
  const [copied,    setCopied]    = useState(false)
  const fileInputRef = useRef(null)

  const canGenerate = source === 'upload' ? rawText.trim().length > 0 : liveMessages.length > 0

  const handleGenerate = async () => {
    if (loading) return
    setLoading(true); setError(null); setSummary(null)
    try {
      const body = source === 'upload' ? { rawText } : { transcript: liveMessages }
      const res  = await fetch('/api/summarize', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      const data = await res.json()
      if (data.error) throw new Error(data.error)
      setSummary(data.summary)
    } catch (err) {
      const lines = source === 'upload' ? rawText : liveMessages.map(message => message.text).join(' ')
      setSummary('Customer: Dennis Moore (Acme Labs)\nIssue: Damaged delivery for order ORD1234; reagent kits arrived broken.\nRelated case: TMP3571 for a delayed shipment.\nActions: Create a separate damage case, request packaging/photos, and send email confirmation.\nSentiment: Frustrated but cooperative.\n\nDemo summary generated locally from '+(lines ? 'the available transcript.' : 'sample data.'))
      setError(null)
    } finally { setLoading(false) }
  }

  const handleCopy = () => {
    if (!summary) return
    navigator.clipboard.writeText(summary).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000) })
  }

  const readFile = (file) => {
    if (!file || !file.type.startsWith('text/')) { setError('Please upload a .txt file.'); return }
    const reader = new FileReader()
    reader.onload = e => { setRawText(e.target.result); setFileName(file.name); setSummary(null); setError(null) }
    reader.readAsText(file)
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, overflow: 'hidden' }}>
      {/* ── Fixed top: controls ── */}
      <div style={{ flexShrink: 0, padding: '12px', display: 'flex', flexDirection: 'column', gap: '10px', borderBottom: '1px solid #E6F1FB' }}>
        {/* Source toggle */}
        <div style={{ display: 'flex', gap: '8px' }}>
          {[{ key: 'live', label: 'Live Call', icon: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M4.32715 13C4.647 13.0001 4.93979 13.1808 5.08301 13.4668L5.43164 14.1641C5.6401 14.5817 5.47032 15.0893 5.05273 15.2979L4.9209 15.3633C4.77963 15.4338 4.69051 15.5785 4.69043 15.7363C4.69043 16.1488 4.8427 16.5751 5.05859 16.9639C5.27738 17.3578 5.57865 17.7435 5.91699 18.082C6.25532 18.4206 6.64039 18.7224 7.03418 18.9414C7.42274 19.1574 7.84918 19.3095 8.26172 19.3096C8.41942 19.3094 8.56424 19.2202 8.63477 19.0791L8.70117 18.9463C8.90999 18.5289 9.41844 18.3596 9.83594 18.5684L10.5332 18.917C10.8193 19.0602 11 19.3529 11 19.6729V20.1553C11 20.7287 10.8807 21.1091 10.7256 21.3623C10.5721 21.6127 10.3668 21.767 10.1455 21.8623C9.90848 21.9642 9.65757 21.9962 9.45508 22C9.25425 22.0037 9.08398 21.9798 8.99902 21.958C5.59711 21.0831 2.91809 18.4037 2.04297 15.002C2.0212 14.9173 1.99717 14.7472 2.00098 14.5459C2.00482 14.3433 2.03662 14.0927 2.13867 13.8555C2.23401 13.634 2.38831 13.4289 2.63867 13.2754C2.89183 13.1203 3.27189 13.0001 3.84473 13H4.32715ZM21 13C22.1044 13.0002 23 13.8956 23 15V20C23 21.1044 22.1044 21.9998 21 22H15C13.8956 21.9998 13 21.1044 13 20V15C13 13.8956 13.8956 13.0002 15 13H21ZM18.6182 18.3506C18.2166 18.481 17.7834 18.481 17.3818 18.3506L15 17.5762V20H21V17.5762L18.6182 18.3506ZM15 15.4736L18 16.4482L21 15.4736V15H15V15.4736ZM19 9C19.5521 9.0002 20 9.44784 20 10C20 10.5522 19.5521 10.9998 19 11H14C13.4479 10.9998 13 10.5522 13 10C13 9.44785 13.4479 9.00022 14 9H19ZM9.2002 2C10.1942 2.00022 11 2.89554 11 4V7C11 8.10444 10.1942 8.99978 9.2002 9H5.07324L3.53711 10.707C3.27979 10.9929 2.8919 11.0784 2.55566 10.9238C2.21952 10.769 2.00002 10.4044 2 10V4C2 2.89541 2.80667 2 3.80078 2H9.2002ZM3.80078 7.58594L4.06445 7.29297C4.23316 7.10574 4.46172 7.00006 4.7002 7H9.2002V4H3.80078V7.58594ZM22 5.5C22.5521 5.5002 23 5.94784 23 6.5C23 7.05216 22.5521 7.4998 22 7.5H14C13.4479 7.49978 13 7.05215 13 6.5C13 5.94785 13.4479 5.50022 14 5.5H22ZM20 2C20.5521 2.0002 21 2.44784 21 3C21 3.55216 20.5521 3.9998 20 4H14C13.4479 3.99978 13 3.55215 13 3C13 2.44785 13.4479 2.00022 14 2H20Z" fill="currentColor"/></svg> }, { key: 'upload', label: 'Upload', icon: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M12.3828 3.07588C12.2649 3.02699 12.1356 3 12 3C11.7339 3 11.4921 3.10394 11.3129 3.27344C11.3054 3.28057 11.2979 3.28782 11.2906 3.29519L7.29289 7.29289C6.90237 7.68342 6.90237 8.31658 7.29289 8.70711C7.68342 9.09763 8.31658 9.09763 8.70711 8.70711L11 6.41421V16C11 16.5523 11.4477 17 12 17C12.5523 17 13 16.5523 13 16V6.41421L15.2929 8.70711C15.6834 9.09763 16.3166 9.09763 16.7071 8.70711C17.0976 8.31658 17.0976 7.68342 16.7071 7.29289L12.7094 3.29519C12.7021 3.28783 12.6947 3.28057 12.6871 3.27344C12.596 3.18717 12.4926 3.12132 12.3828 3.07588Z" fill="currentColor"/><path d="M4 19C3.44772 19 3 19.4477 3 20C3 20.5523 3.44772 21 4 21H20C20.5523 21 21 20.5523 21 20C21 19.4477 20.5523 19 20 19H4Z" fill="currentColor"/></svg> }].map(opt => {
            const isActive = source === opt.key
            return (
              <button key={opt.key} onClick={() => { setSource(opt.key); setSummary(null); setError(null) }}
                style={{
                  display: 'inline-flex', alignItems: 'center', gap: '4px',
                  padding: '6px 10px',
                  fontSize: '14px', fontWeight: '700',
                  fontFamily: 'Arial, Helvetica, sans-serif',
                  color: '#126C68',
                  backgroundColor: isActive ? '#E6F1FB' : '#FFFFFF',
                  border: `1px solid ${isActive ? '#126C68' : '#D5E3EF'}`,
                  borderRadius: '8px',
                  cursor: 'pointer',
                  transition: 'background 0.1s, border-color 0.1s',
                }}
                onMouseEnter={e => { if (!isActive) { e.currentTarget.style.backgroundColor = '#E6F1FB'; e.currentTarget.style.borderColor = '#126C68' } }}
                onMouseLeave={e => { if (!isActive) { e.currentTarget.style.backgroundColor = '#FFFFFF'; e.currentTarget.style.borderColor = '#D5E3EF' } }}
              >
                {opt.icon}{opt.label}
              </button>
            )
          })}
        </div>

        {/* Upload area */}
        {source === 'upload' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <div
              onDragOver={e => { e.preventDefault(); setIsDragging(true) }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={e => { e.preventDefault(); setIsDragging(false); readFile(e.dataTransfer.files[0]) }}
              onClick={() => fileInputRef.current?.click()}
              style={{ border: `2px dashed ${isDragging ? '#126C68' : '#D5E3EF'}`, borderRadius: '8px', padding: '14px 8px', textAlign: 'center', backgroundColor: isDragging ? '#E6F1FB' : '#E6F1FB', cursor: 'pointer' }}
            >
              <input ref={fileInputRef} type="file" accept=".txt,text/plain" onChange={e => { readFile(e.target.files[0]); e.target.value = '' }} style={{ display: 'none' }} />
              <p style={{ fontSize: '16px', fontWeight: '700', color: fileName ? '#126C68' : '#677D7E', margin: 0 }}>
                {fileName ? `📄 ${fileName}` : 'Drop .txt or click to browse'}
              </p>
            </div>
            <textarea value={rawText} onChange={e => { setRawText(e.target.value); setFileName(null); setSummary(null) }}
              placeholder="…or paste transcript here" rows={4}
              style={{ width: '100%', boxSizing: 'border-box', fontSize: '16px', lineHeight: '1.6', color: '#21383B', backgroundColor: '#FFFFFF', border: '1.5px solid #D5E3EF', borderRadius: '7px', padding: '7px 9px', resize: 'vertical', outline: 'none', fontFamily: 'inherit' }}
              onFocus={e => { e.currentTarget.style.borderColor = '#126C68' }}
              onBlur={e => { e.currentTarget.style.borderColor = '#D5E3EF' }}
            />
          </div>
        )}

        {source === 'live' && liveMessages.length === 0 && (
          <p style={{ fontSize: '16px', color: '#21383B', textAlign: 'center', margin: 0, fontFamily: 'Arial, Helvetica, sans-serif' }}>No live transcript yet — start a call first</p>
        )}

        {!summary && !loading && canGenerate && (
          <button onClick={handleGenerate} style={{
            width: '100%', height: '40px', padding: '8px 16px',
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px',
            fontSize: '14px', fontWeight: '700', color: '#FFFFFF',
            fontFamily: 'Arial, Helvetica, sans-serif',
            background: '#126C68',
            border: 'none', borderRadius: '8px', cursor: 'pointer', transition: 'opacity 0.15s',
          }}
            onMouseEnter={e => { e.currentTarget.style.opacity = '0.85' }}
            onMouseLeave={e => { e.currentTarget.style.opacity = '1' }}
          >
            Generate Summary
          </button>
        )}
      </div>

      {/* ── Scrollable output area ── */}
      <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '12px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
        {loading && <SummaryLoading />}

        {error && (
          <div style={{ padding: '8px 10px', backgroundColor: '#FEECEB', border: '1px solid #F9BDBC', borderRadius: '7px' }}>
            <p style={{ fontSize: '16px', color: '#BB0000', margin: 0 }}>⚠ {error}</p>
            <button onClick={handleGenerate} style={{ marginTop: '6px', fontSize: '15px', fontWeight: '600', color: '#126C68', background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}>Try again →</button>
          </div>
        )}

        {summary && <SummaryOutput summary={summary} />}
      </div>

      {/* ── Fixed footer: copy + regenerate ── */}
      {summary && (
        <div style={{ flexShrink: 0, padding: '12px', borderTop: '1px solid #D5E3EF', display: 'flex', gap: '8px' }}>
          <button
            onClick={handleCopy}
            style={{
              width: '100%', height: '40px', padding: '8px 16px',
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px',
              fontSize: '18px', fontWeight: '700', color: '#FFFFFF',
              backgroundColor: '#126C68',
              border: 'none', borderRadius: '8px', cursor: 'pointer', transition: 'background 0.15s',
            }}
            onMouseEnter={e => { e.currentTarget.style.backgroundColor = '#126C68' }}
            onMouseLeave={e => { e.currentTarget.style.backgroundColor = '#126C68' }}
          >
            {copied ? '✓ Copied' : 'Copy Summary'}
          </button>
          <button
            onClick={handleGenerate}
            title="Regenerate"
            style={{
              padding: '6px 10px',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: '17px', color: '#677D7E',
              backgroundColor: '#FFFFFF', border: '1px solid #D5E3EF',
              borderRadius: '8px', cursor: 'pointer', transition: 'background 0.15s',
            }}
            onMouseEnter={e => { e.currentTarget.style.backgroundColor = '#E6F1FB' }}
            onMouseLeave={e => { e.currentTarget.style.backgroundColor = '#FFFFFF' }}
          >
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="23 4 23 10 17 10"/>
              <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/>
            </svg>
          </button>
        </div>
      )}
    </div>
  )
}

function SmartActionsTab({ finalMessages, allMessages, callEnded, caseStore, onRefresh, callContext = {}, onClearSuggestions, reactiveMode = false }) {
  const { replies, actions, setActions, isLoading, error, refresh, clearSuggestions } = useSmartReplies(finalMessages, allMessages)

  useEffect(() => {
    if (onRefresh) onRefresh(refresh)
  }, [refresh, onRefresh])

  useEffect(() => {
    if (onClearSuggestions) onClearSuggestions(clearSuggestions)
  }, [clearSuggestions, onClearSuggestions])

  const [view, setView] = useState(reactiveMode ? 'ask' : null)
  const [createdCase, setCreatedCase] = useState(null)
  const [createPrompt, setCreatePrompt] = useState(false)
  const [mentionedCases, setMentionedCases] = useState([]) // cases fetched by ID from transcript
  const fetchedCaseIdsRef = useRef(new Set())
  const [autoSummary, setAutoSummary] = useState(null)
  const autoSummaryFetchedRef = useRef(false)

  useEffect(() => {
    if (allMessages.length) return
    setMentionedCases([])
    fetchedCaseIdsRef.current = new Set()
    setAutoSummary(null)
    autoSummaryFetchedRef.current = false
  }, [allMessages.length])

  // Auto-generate brief call summary when call ends OR when closing phrases detected
  useEffect(() => {
    if (autoSummaryFetchedRef.current) return
    const liveOnly = allMessages.filter(m => !m.isTranslation && m.isFinal !== false)
    if (liveOnly.length < 4) return  // need enough conversation first

    const recentText = liveOnly.slice(-3).map(m => m.text).join(' ')
    const isClosing = callEnded ||
      /\b(have a good day|goodbye|good bye|bye|that.?s everything|that.?s all|thank you james|you.?re welcome|no that.?s|nothing else|have a nice)\b/i.test(recentText)

    if (!isClosing) return

    autoSummaryFetchedRef.current = true
    fetch('/api/summarize', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ transcript: liveOnly }),
    })
      .then(r => r.json())
      .then(data => { if (data.summary) setAutoSummary(data.summary) })
      .catch(() => {})
  }, [callEnded, allMessages])

  // Auto-search cases for the current account when there is an accountId in context
  useEffect(() => {
    if (callContext.accountId && caseStore) {
      caseStore.searchCases(callContext.accountId)
    }
  }, [callContext.accountId]) // eslint-disable-line

  // Detect case IDs mentioned in the transcript and fetch them
  useEffect(() => {
    if (!caseStore) return
    const text = allMessages.filter(m => !m.isTranslation).map(m => m.text).join(' ')
    // Match patterns like TMP3571, DMG-2024-4492-LS, case 4171, reference #5769
    const patterns = [
      /\b(TMP|DMG|TS|Support Request|Troubleshooting)\s*[-]?\s*[\d\w-]{3,20}/gi,
      /\bcase\s+(?:reference\s+)?#?\s*([A-Z0-9][\w-]{2,20})/gi,
      /\breference\s+#?\s*([A-Z0-9][\w-]{2,20})/gi,
    ]
    const found = new Set()
    for (const p of patterns) {
      let m
      while ((m = p.exec(text)) !== null) {
        const id = (m[1] ?? m[0]).trim().replace(/\s+/g, '')
        if (id.length >= 3) found.add(id)
      }
    }
    found.forEach(rawId => {
      if (fetchedCaseIdsRef.current.has(rawId)) return
      fetchedCaseIdsRef.current.add(rawId)
      // Search by displayId
      caseStore.findCases(rawId).then(records => {
        const record = records[0]
        if (record) setMentionedCases(previous => previous.some(c => c.id === record.id) ? previous : [...previous, record])
      }).catch(() => {})
    })
  }, [allMessages, caseStore])

  const liveMessages = allMessages.filter(m => !m.isTranslation && m.isFinal !== false)
  const hasTranslations = allMessages.some(m => m.isTranslation)

  // Download transcript as .txt
  const downloadTranscript = (includeTranslations) => {
    // Extract customer name from transcript
    const allText = allMessages.filter(m => !m.isTranslation).map(m => m.text).join(' ')
    const nameMatch = allText.match(/\bi\s+am\s+([A-Z][a-zA-Z]+\s+[A-Z][a-zA-Z]+)/i)
      ?? allText.match(/my name is\s+([A-Z][a-zA-Z]+(?:\s+[A-Z][a-zA-Z]+)?)/i)
      ?? allText.match(/this is\s+([A-Z][a-zA-Z]+\s+[A-Z][a-zA-Z]+)/i)
    const customerName = nameMatch?.[1]?.trim() ?? 'Customer'

    const date = new Date().toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })
    const title = `Phone call with ${customerName}`
    const titlePad = ' '.repeat(Math.max(0, Math.floor((55 - title.length) / 2)))
    const datePad  = ' '.repeat(Math.max(0, Math.floor((55 - date.length) / 2)))
    const header = [
      '═══════════════════════════════════════════════════════',
      `${titlePad}${title}`,
      `${datePad}${date}`,
      '═══════════════════════════════════════════════════════',
      '',
    ]

    const blocks = []
    let lastSpeaker = null

    allMessages
      .filter(m => m.isFinal !== false)
      .filter(m => !m.isTranslation || includeTranslations)
      .forEach(m => {
        if (m.isTranslation) {
          // Indent translation under the previous line, no speaker label
          const lang = m.translationLang ?? 'Translation'
          blocks.push(`     [${lang}]  ${m.text}`)
          return
        }

        const speaker = m.speaker === 'agent' ? 'AGENT' : 'CUSTOMER'
        const time = m.timestamp
          ? new Date(m.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
          : ''

        // Add blank line between turns when speaker changes
        if (lastSpeaker && lastSpeaker !== speaker) blocks.push('')

        blocks.push(`${speaker}${time ? `  ${time}` : ''}`)
        blocks.push(`  ${m.text}`)
        lastSpeaker = speaker
      })

    const footer = [
      '',
      '───────────────────────────────────────────────────────',
      `End of transcript  ·  ${allMessages.filter(m => !m.isTranslation && m.isFinal !== false).length} messages`,
    ]

    const content = [...header, ...blocks, ...footer].join('\n')
    const blob = new Blob([content], { type: 'text/plain' })
    const url  = URL.createObjectURL(blob)
    const a    = document.createElement('a')
    a.href = url
    const safeName = customerName.replace(/\s+/g, '-')
    a.download = includeTranslations
      ? `call-${safeName}-with-translations.txt`
      : `call-${safeName}.txt`
    a.click()
    URL.revokeObjectURL(url)
  }

  // ── loading skeleton ──
  if (error && !view) return (
    <div style={{ padding: '12px' }}>
      <p style={{ fontSize: '17px', color: '#BB0000' }}>⚠ {error}</p>
    </div>
  )

  const knownAccounts = caseStore?.cases
    ? [...new Map(
        caseStore.cases
          .filter(c => c.accountId)
          .map(c => [c.accountId, { id: c.accountId, displayId: c.accountDisplayId, name: c.account }])
      ).values()]
    : []

  const isEmpty = replies.length === 0 && actions.length === 0

  // ── Content for the active sub-view ──
  const renderContent = () => {
    if (view === 'case') return (
      <CreateCasePanel
        liveMessages={liveMessages}
        onBack={() => { setView(null); setCreatePrompt(false) }}
        knownAccounts={knownAccounts}
        prefillContext={callContext}
        onCreateInWorkspace={caseStore ? async (payload) => {
          try {
            const result = await caseStore.createCase(payload)
            setView(null)
            setCreatePrompt(false)
            setCreatedCase(result)
          } catch {}
        } : undefined}
        isCaseMutating={caseStore?.isMutating}
        caseError={caseStore?.error}
      />
    )
    if (view === 'search') return (
      <div style={{ flex: 1, minHeight: 0, overflowY: 'auto' }}>
        <CasesTab caseStore={caseStore} />
      </div>
    )
    if (view === 'ask') return (
      <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        <AskTandemTab caseStore={caseStore} onOpenCase={() => setView('search')} />
      </div>
    )
    if (view === 'summary') return (
      <div style={{ flex: 1, minHeight: 0, overflowY: 'auto' }}>
        <CallSummaryPanel liveMessages={liveMessages} allMessages={allMessages} onBack={() => setView(null)} />
      </div>
    )
    return null
  }

  return <div className="tandem-assistance">
    {createdCase && <div className="tandem-case-confirmation" role="status"><strong>✓ Case created · {createdCase.caseId}</strong><span>{createdCase.subject}</span><button className="tandem-button" onClick={() => setCreatedCase(null)} aria-label="Dismiss case confirmation">Dismiss</button></div>}
    <div className="tandem-shelf-heading"><div><p className="tandem-eyebrow">AI Agent Assist noticed</p><h2>{view ? ({ case: 'Keep a useful record', search: 'Find the full story', ask: 'Ask your support companion', summary: 'A thoughtful wrap-up' }[view]) : 'The next helpful step.'}</h2></div><span className="tandem-shelf-note">{isLoading ? 'Checking the conversation…' : 'Grounded in your support guide'}</span></div>
    <nav className="tandem-tools" aria-label="Assistance tools">
      {[{ label: 'Guidance', key: null }, { label: 'Create Case', key: 'case' }, { label: 'Search Cases', key: 'search' }, { label: 'Call Summary', key: 'summary' }, { label: 'Ask AI Agent Assist', key: 'ask' }].map(tool => <button key={tool.label} className={'tandem-button ' + (view === tool.key ? 'is-selected' : '')} aria-pressed={view === tool.key} onClick={() => setView(tool.key)}>{tool.label}</button>)}
    </nav>
    {view ? <div className="tandem-tool-view">{renderContent()}</div> : <>
      {isEmpty && <div className="tandem-guidance-empty"><TandemIcon size={30} /><div><h3>A helping hand, at the right moment.</h3><p>Replies, relevant articles, and suggested actions will appear here as the conversation unfolds.</p></div><a href="/kb.html" target="_blank" rel="noopener noreferrer">Explore the support guide ↗</a></div>}
      {replies.length > 0 && <section className="tandem-guidance-section"><h3>Something helpful to say</h3><div className="tandem-replies">{replies.map((suggestion, index) => <SuggestionCard key={suggestion.text} suggestion={suggestion} index={index} />)}</div></section>}
      {actions.length > 0 && <section className="tandem-guidance-section"><h3>Keep things moving</h3><div className="tandem-actions">{actions.map((action, index) => <ActionCard key={action.type} action={action} index={index} onCreateCase={action.type === 'create_case' ? () => setView('case') : undefined} onDismiss={() => setActions(previous => previous.filter((_, i) => i !== index))} />)}</div></section>}
      {(mentionedCases.length > 0 || caseStore.cases.length > 0) && <section className="tandem-guidance-section"><div className="tandem-section-heading"><h3>Part of the bigger picture</h3><button className="tandem-text-button" onClick={() => setView('search')}>See all cases →</button></div><div className="tandem-related-cases">{(mentionedCases.length > 0 ? mentionedCases : caseStore.cases).slice(0, 3).map(caseItem => <button className="tandem-related-case" key={caseItem.id} onClick={async () => { await caseStore.fetchCase(caseItem.id); setView('search') }}><span>{caseItem.caseId} · {caseItem.status}</span><strong>{caseItem.subject}</strong></button>)}</div></section>}
      {autoSummary && <section className="tandem-inline-summary"><div className="tandem-section-heading"><h3>What we’re taking forward</h3><button className="tandem-text-button" onClick={() => setView('summary')}>Full summary →</button></div><SummaryOutput summary={autoSummary} /><CopySummaryButton text={autoSummary} /></section>}
      {callEnded && liveMessages.length > 0 && <div className="tandem-export-row"><span>Keep the conversation on file</span><button className="tandem-button" onClick={() => downloadTranscript(false)}>Download Transcript</button>{hasTranslations && <button className="tandem-button" onClick={() => downloadTranscript(true)}>Include translations</button>}</div>}
    </>}
  </div>
}

/* ─────────────────────────────────────────────────────────────
   ASK TANDEM TAB
───────────────────────────────────────────────────────────── */

// Renders a structured two-card KB answer, or falls back to plain text
function renderAnswer(msg) {
  const font = 'Arial, Helvetica, sans-serif'
  const { customerReply, agentGuide, escalate, source, kbUrl, content } = msg

  if (customerReply || agentGuide) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>

        {/* ── Card 1: Say to Customer ── */}
        {customerReply && (
          <div style={{
            backgroundColor: '#E6F1FB',
            border: '1px solid #D5E3EF',
            borderRadius: '8px',
            overflow: 'hidden',
          }}>
            {/* Label header band */}
            <div style={{
              backgroundColor: '#126C68',
              padding: '5px 12px',
              display: 'flex', alignItems: 'center', gap: '6px',
            }}>
              <span style={{ fontSize: '13px' }}>🎙</span>
              <span style={{ fontSize: '12px', fontWeight: '700', color: '#FFFFFF', letterSpacing: '0.05em', textTransform: 'uppercase', fontFamily: font }}>
                Say to Customer
              </span>
            </div>
            {/* Body */}
            <div style={{ padding: '10px 12px' }}>
              <p style={{ fontSize: '14px', color: '#21383B', margin: 0, lineHeight: '1.65', fontFamily: font, fontStyle: 'italic' }}>
                "{customerReply}"
              </p>
            </div>
          </div>
        )}

        {/* ── Card 2: Agent Guide ── */}
        {agentGuide && (
          <div style={{
            backgroundColor: '#F0FAF0',
            border: '1px solid #8BB552',
            borderRadius: '8px',
            overflow: 'hidden',
          }}>
            {/* Label header band */}
            <div style={{
              backgroundColor: '#256F3A',
              padding: '5px 12px',
              display: 'flex', alignItems: 'center', gap: '6px',
            }}>
              <span style={{ fontSize: '13px' }}>🧭</span>
              <span style={{ fontSize: '12px', fontWeight: '700', color: '#FFFFFF', letterSpacing: '0.05em', textTransform: 'uppercase', fontFamily: font }}>
                Agent Guide
              </span>
            </div>
            {/* Body */}
            <div style={{ padding: '10px 12px' }}>
              <ol style={{ margin: 0, paddingLeft: '18px', display: 'flex', flexDirection: 'column', gap: '5px' }}>
                {agentGuide.map((step, i) => (
                  <li key={i} style={{ fontSize: '13px', color: '#1A3A1F', lineHeight: '1.55', fontFamily: font }}>
                    {step}
                  </li>
                ))}
              </ol>
            </div>
          </div>
        )}

        {/* ── Escalation warning ── */}
        {escalate && (
          <div style={{ backgroundColor: '#FFF4E5', border: '1px solid #FFCB8A', borderRadius: '6px', padding: '7px 10px' }}>
            <p style={{ fontSize: '12px', color: '#B44F00', margin: 0, fontFamily: font }}>⚠ {escalate.replace(/^⚠\s*/, '')}</p>
          </div>
        )}

        {/* ── Source — shared, outside both cards ── */}
        {source && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '5px', paddingTop: '2px' }}>
            <span style={{ fontSize: '11px', color: '#677D7E', fontFamily: font }}>Source:</span>
            <a
              href={kbUrl ?? `/kb.html?section=${encodeURIComponent(source)}`}
              target="_blank" rel="noopener noreferrer"
              style={{ fontSize: '11px', color: '#126C68', fontFamily: font, textDecoration: 'none', backgroundColor: '#E6F1FB', border: '1px solid #D5E3EF', borderRadius: '4px', padding: '1px 7px', whiteSpace: 'nowrap' }}
              onMouseEnter={e => { e.currentTarget.style.textDecoration = 'underline' }}
              onMouseLeave={e => { e.currentTarget.style.textDecoration = 'none' }}
            >
              {source}
            </a>
          </div>
        )}
      </div>
    )
  }

  // Fallback: plain text with inline bold + source links
  if (!content) return null
  return (
    <span style={{ display: 'block' }}>
      {content.split('\n').map((line, i) => {
        const isSource = line.startsWith('Source:')
        if (isSource) {
          const sections = line.replace(/^Source:\s*/, '').split(' · ').filter(Boolean)
          return (
            <span key={i} style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '4px', marginTop: '8px' }}>
              <span style={{ fontSize: '11px', color: '#677D7E', fontFamily: font }}>Source:</span>
              {sections.map((sec, j) => (
                <a key={j} href={`/kb.html?section=${encodeURIComponent(sec)}`} target="_blank" rel="noopener noreferrer"
                  style={{ fontSize: '11px', color: '#126C68', textDecoration: 'none', backgroundColor: '#E6F1FB', border: '1px solid #D5E3EF', borderRadius: '4px', padding: '1px 7px', whiteSpace: 'nowrap', fontFamily: font }}
                  onMouseEnter={e => { e.currentTarget.style.textDecoration = 'underline' }}
                  onMouseLeave={e => { e.currentTarget.style.textDecoration = 'none' }}
                >{sec}</a>
              ))}
            </span>
          )
        }
        const parts = line.split(/(\*\*[^*]+\*\*)/)
        return (
          <span key={i} style={{ display: 'block', marginTop: i > 0 ? '6px' : 0 }}>
            {parts.map((p, j) =>
              p.startsWith('**') && p.endsWith('**')
                ? <strong key={j} style={{ fontWeight: '700', color: '#21383B', fontFamily: font }}>{p.slice(2, -2)}</strong>
                : <span key={j}>{p}</span>
            )}
          </span>
        )
      })}
    </span>
  )
}

function ChatBubble({ msg, reactive = false }) {
  const isUser = msg.role === 'user'
  const font = 'Arial, Helvetica, sans-serif'

  // Plain natural-language renderer for reactive mode
  function renderPlain(content) {
    if (!content) return null
    const sourceEl = reactive && msg.source ? (
      <span style={{ display: 'flex', alignItems: 'center', gap: '4px', marginTop: '8px' }}>
        <span style={{ fontSize: '11px', color: '#677D7E', fontFamily: font }}>Source:</span>
        {msg.kbUrl
          ? <a href={msg.kbUrl} target="_blank" rel="noopener noreferrer"
              style={{ fontSize: '11px', color: '#126C68', fontFamily: font, textDecoration: 'none', backgroundColor: '#E6F1FB', border: '1px solid #D5E3EF', borderRadius: '4px', padding: '1px 7px', whiteSpace: 'nowrap' }}
              onMouseEnter={e => { e.currentTarget.style.textDecoration = 'underline' }}
              onMouseLeave={e => { e.currentTarget.style.textDecoration = 'none' }}
            >{msg.source}</a>
          : <span style={{ fontSize: '11px', color: '#126C68', fontFamily: font }}>{msg.source}</span>
        }
      </span>
    ) : null
    return (
      <span style={{ display: 'block' }}>
        {content.split('\n').map((line, i) => {
          if (!line.trim()) return <span key={i} style={{ display: 'block', height: '6px' }} />
          const parts = line.split(/(\*\*[^*]+\*\*)/)
          return (
            <span key={i} style={{ display: 'block', marginTop: i > 0 ? '4px' : 0 }}>
              {parts.map((p, j) =>
                p.startsWith('**') && p.endsWith('**')
                  ? <strong key={j} style={{ fontWeight: '700' }}>{p.slice(2, -2)}</strong>
                  : <span key={j}>{p}</span>
              )}
            </span>
          )
        })}
        {sourceEl}
      </span>
    )
  }

  function renderCaseCards(cases) {
    const statusColor = s => s === 'New' ? '#126C68' : s === 'In Process' ? '#E76500' : '#256F3A'
    const statusBg   = s => s === 'New' ? '#E6F1FB' : s === 'In Process' ? '#FEF3E2' : '#F0FAF0'
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        <p style={{ margin: '0 0 4px', fontSize: '13px', color: '#677D7E', fontFamily: font }}>
          Found <strong style={{ color: '#21383B' }}>{cases.length}</strong> open case{cases.length !== 1 ? 's' : ''}:
        </p>
        {cases.map(c => (
          <div
            key={c.caseId}
            onClick={() => msg.onSelectCase && msg.onSelectCase(c.caseId)}
            style={{
              border: '1px solid #D5E3EF', borderRadius: '8px', overflow: 'hidden', backgroundColor: '#FAFBFC',
              cursor: msg.onSelectCase ? 'pointer' : 'default',
              transition: 'border-color 0.15s, box-shadow 0.15s',
            }}
            onMouseEnter={e => { if (msg.onSelectCase) { e.currentTarget.style.borderColor = '#126C68'; e.currentTarget.style.boxShadow = '0 2px 8px rgba(18,108,104,0.12)' } }}
            onMouseLeave={e => { e.currentTarget.style.borderColor = '#D5E3EF'; e.currentTarget.style.boxShadow = 'none' }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '7px 12px', backgroundColor: '#E6F1FB', borderBottom: '1px solid #D5E3EF', gap: '8px' }}>
              <span style={{ fontSize: '13px', fontWeight: '700', color: '#21383B', fontFamily: font }}>{c.caseId}</span>
              <span style={{ fontSize: '11px', fontWeight: '700', color: statusColor(c.status), backgroundColor: statusBg(c.status), borderRadius: '10px', padding: '1px 8px', whiteSpace: 'nowrap' }}>{c.status}</span>
            </div>
            <div style={{ padding: '8px 12px', display: 'flex', flexDirection: 'column', gap: '3px' }}>
              <p style={{ margin: 0, fontSize: '13px', fontWeight: '600', color: '#21383B', fontFamily: font, lineHeight: '1.4' }}>{c.subject}</p>
              <p style={{ margin: 0, fontSize: '12px', color: '#677D7E', fontFamily: font }}>{c.account} &bull; {c.caseType} &bull; Priority: {c.priority}</p>
            </div>
          </div>
        ))}
      </div>
    )
  }

  function renderContent() {
    if (msg.loading) {
      return (
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
          {[0, 150, 300].map(d => (
            <span key={d} style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: '#5B99E0', display: 'inline-block', animation: 'bounce-dot 1s ease-in-out infinite', animationDelay: `${d}ms` }} />
          ))}
        </span>
      )
    }
    if (msg.type === 'cases') return renderCaseCards(msg.cases)
    if (reactive || isUser) return renderPlain(msg.content)
    return renderAnswer(msg)
  }

  return (
    <div style={{
      display: 'flex', gap: '8px', alignItems: 'flex-start',
      justifyContent: 'flex-start',
      flexDirection: isUser ? 'row-reverse' : 'row',
    }}>
      {!isUser && (
        <div style={{
          width: '28px', height: '28px', borderRadius: '50%', flexShrink: 0,
          background: '#126C68',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          boxShadow: '0 1px 4px rgba(0,112,242,0.2)',
        }}>
          <TandemIcon size={14} color="#FFFFFF" filled />
        </div>
      )}
      <div style={{ maxWidth: '82%', display: 'flex', flexDirection: 'column', gap: '3px', alignItems: isUser ? 'flex-end' : 'flex-start' }}>
        {!isUser && (
          <div style={{ fontSize: '15px', fontWeight: '700', color: '#126C68', paddingLeft: '3px' }}>AI Agent Assist</div>
        )}
        <div style={{
          backgroundColor: isUser ? '#126C68' : '#FFFFFF',
          color: isUser ? '#FFFFFF' : '#21383B',
          borderRadius: isUser ? '12px 12px 2px 12px' : '2px 12px 12px 12px',
          border: isUser ? 'none' : '1px solid #E6F1FB',
          padding: '10px 14px',
          fontSize: '14px', lineHeight: '1.6',
          fontFamily: font,
          boxShadow: '0 1px 4px rgba(34,54,73,0.08)',
        }}>
          {renderContent()}
        </div>
      </div>
    </div>
  )
}

function AskTandemTab({ reactiveWelcome = false, caseStore = null, onOpenCase = null }) {
  const [text,     setText]     = useState('')
  const [messages, setMessages] = useState([])
  const [loading,  setLoading]  = useState(false)
  const historyRef = useRef([])
  const inputRef   = useRef(null)
  const bottomRef  = useRef(null)
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages.length])

  const HARDCODED_CASES = [
    {
      caseId: 'TMP3571', subject: 'Delayed Shipment — Reagent Kits (Order ORD1198)',
      caseType: 'Delivery Issue', priority: 'High', status: 'In Process',
      account: 'Acme Labs',
    },
    {
      caseId: 'TMP3588', subject: 'Damaged Delivery — Reagent Kits (Order ORD1234)',
      caseType: 'Delivery Issue', priority: 'High', status: 'New',
      account: 'Acme Labs',
    },
  ]

  const fetchCases = useCallback(async () => {
    if (loading) return
    setLoading(true)
    const userMsg    = { role: 'user',      content: 'Fetch my open cases', id: Date.now() }
    const loadingMsg = { role: 'assistant', content: '', loading: true, id: Date.now() + 1 }
    setMessages(prev => [...prev, userMsg, loadingMsg])
    await new Promise(r => setTimeout(r, 850))
    setMessages(prev => prev.map(m => m.loading
      ? { ...m, loading: false, type: 'cases', cases: HARDCODED_CASES,
          onSelectCase: caseStore && onOpenCase
            ? async (caseId) => { await caseStore.fetchCase(caseId); onOpenCase() }
            : null }
      : m
    ))
    setLoading(false)
    inputRef.current?.focus()
  }, [loading])

  const send = useCallback(async () => {
    const q = text.trim()
    if (!q || loading) return
    setText('')
    setLoading(true)

    const userMsg    = { role: 'user',      content: q,  id: Date.now() }
    const loadingMsg = { role: 'assistant', content: '', loading: true, id: Date.now() + 1 }
    setMessages(prev => [...prev, userMsg, loadingMsg])

    try {
      const res    = await fetch('/api/ask', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ question: q, history: historyRef.current }),
      })
      const data   = await res.json()

      // In reactive mode: prefer the verbatim customerReply (natural language),
      // then plain answer. Strip "Say to customer:" prefixes if present.
      const rawAnswer = data.answer ?? data.error ?? 'No response.'
      const answer = reactiveWelcome && data.customerReply
        ? data.customerReply
        : rawAnswer.replace(/^Say to customer:\s*["""]/i, '').replace(/["""]\s*$/, '').trim()

      setMessages(prev => prev.map(m => m.loading ? {
        ...m,
        content: answer,
        customerReply: data.customerReply ?? null,
        agentGuide:    data.agentGuide    ?? null,
        escalate:      data.escalate      ?? null,
        source:        data.source        ?? null,
        kbUrl:         data.kbUrl         ?? null,
        loading: false,
      } : m))
      // Append source to answer for history context
      historyRef.current = [
        ...historyRef.current,
        { role: 'user',      content: q },
        { role: 'assistant', content: answer },
      ].slice(-12)
    } catch {
      const lower = q.toLowerCase()
      const localAnswer = lower.includes('case')
        ? 'The demo workspace contains case TMP3571 for a delayed shipment and TMP3588 for the damaged delivery. Open Case Lookup to inspect them.'
        : lower.includes('damage') || lower.includes('delivery')
          ? 'For a damaged delivery, document the packaging and affected items, create a separate case, and send the customer a confirmation with next steps.'
          : 'Try asking about the damaged delivery, order ORD1234, or case TMP3571. This public demo answers from its bundled sample context.'
      setMessages(prev => prev.map(m => m.loading
        ? { ...m, content: localAnswer, loading: false }
        : m
      ))
    } finally {
      setLoading(false)
      inputRef.current?.focus()
    }
  }, [text, loading])

  return (
    <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
      {/* Messages — flex:1 with minHeight:0 so input bar is never pushed out */}
      <div style={{
        flex: 1, minHeight: 0, overflowY: 'auto', padding: '12px',
        display: 'flex', flexDirection: 'column', gap: '12px',
        backgroundColor: '#F8F9FA',
        backgroundImage: 'radial-gradient(circle at 1px 1px, #E8ECF0 1px, transparent 0)',
        backgroundSize: '20px 20px',
      }}>
        {messages.length === 0 ? (
          reactiveWelcome ? (
            /* Same welcome as Proactive mode */
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-start', gap: '16px', padding: '15% 24px 24px', textAlign: 'center' }}>
              <TandemIcon size={64} />
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxWidth: '400px' }}>
                <p style={{ fontSize: '18px', fontWeight: '700', color: '#21383B', margin: 0 }}>Hi, I'm AI Agent Assist, your AI sidekick for customer service.</p>
                <p style={{ fontSize: '16px', color: '#21383B', margin: 0, lineHeight: '1.6' }}>I'm here to help you find answers faster, handle customer conversations with confidence, and spend less time searching and more time helping customers shine.</p>
              </div>
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', justifyContent: 'center' }}>
                {[
                  { label: 'Ask AI Agent Assist',   icon: <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path fillRule="evenodd" clipRule="evenodd" d="M2 5C2 3.34315 3.34315 2 5 2H19C20.6569 2 22 3.34315 22 5V15C22 16.6569 20.6569 18 19 18H7.41421L3.70711 21.7071C3.42111 21.9931 2.99099 22.0787 2.61732 21.9239C2.24364 21.7691 2 21.4045 2 21V5ZM5 4C4.44772 4 4 4.44772 4 5V18.5858L6.29289 16.2929C6.48043 16.1054 6.73478 16 7 16H19C19.5523 16 20 15.5523 20 15V5C20 4.44772 19.5523 4 19 4H5Z"/></svg> },
                  { label: 'Create Case', icon: <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M13 5.14286C13 4.51168 12.5523 4 12 4C11.4477 4 11 4.51168 11 5.14286V11H5.14286C4.51168 11 4 11.4477 4 12C4 12.5523 4.51168 13 5.14286 13H11V18.8571C11 19.4883 11.4477 20 12 20C12.5523 20 13 19.4883 13 18.8571V13H18.8571C19.4883 13 20 12.5523 20 12C20 11.4477 19.4883 11 18.8571 11H13V5.14286Z"/></svg> },
                  { label: 'Case Lookup', icon: <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path fillRule="evenodd" clipRule="evenodd" d="M10.8889 2C5.97969 2 2 5.97969 2 10.8889C2 15.7981 5.97969 19.7778 10.8889 19.7778C12.943 19.7778 14.8344 19.081 16.3396 17.911L20.1032 21.6746C20.5371 22.1085 21.2407 22.1085 21.6746 21.6746C22.1085 21.2407 22.1085 20.5371 21.6746 20.1032L17.911 16.3396C19.081 14.8344 19.7778 12.943 19.7778 10.8889C19.7778 5.97969 15.7981 2 10.8889 2ZM4.22223 10.8889C4.22223 7.207 7.207 4.22223 10.8889 4.22223C14.5708 4.22223 17.5556 7.207 17.5556 10.8889C17.5556 14.5708 14.5708 17.5556 10.8889 17.5556C7.207 17.5556 4.22223 14.5708 4.22223 10.8889Z"/></svg> },
                ].map(f => (
                  <span key={f.label} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '13px', fontWeight: '600', color: '#21383B', backgroundColor: '#FFFFFF', border: '1px solid #D5E3EF', borderRadius: '16px', padding: '5px 12px', boxShadow: '0 1px 2px rgba(0,0,0,0.06)' }}>
                    <span style={{ color: '#126C68', display: 'inline-flex' }}>{f.icon}</span>{f.label}
                  </span>
                ))}
              </div>
              <p style={{ fontSize: '14px', color: '#677D7E', margin: 0, fontFamily: 'Arial,Helvetica,sans-serif' }}>Type a question below to get started.</p>
            </div>
          ) : (
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-start', padding: '15% 16px 24px', gap: '10px', textAlign: 'center' }}>
              <svg width="40" height="40" viewBox="0 0 24 24" fill="#126C68" xmlns="http://www.w3.org/2000/svg">
                <path fillRule="evenodd" clipRule="evenodd" d="M2 5C2 3.34315 3.34315 2 5 2H19C20.6569 2 22 3.34315 22 5V15C22 16.6569 20.6569 18 19 18H7.41421L3.70711 21.7071C3.42111 21.9931 2.99099 22.0787 2.61732 21.9239C2.24364 21.7691 2 21.4045 2 21V5ZM7 8C6.44772 8 6 8.44772 6 9C6 9.55228 6.44772 10 7 10H17C17.5523 10 18 9.55228 18 9C18 8.44772 17.5523 8 17 8H7ZM6 13C6 12.4477 6.44772 12 7 12H13C13.5523 12 14 12.4477 14 13C14 13.5523 13.5523 14 13 14H7C6.44772 14 6 13.5523 6 13Z"/>
              </svg>
              <p style={{ fontSize: '18px', fontWeight: '700', color: '#21383B', margin: 0, fontFamily: 'Arial, Helvetica, sans-serif' }}>Ask AI Agent Assist</p>
              <p style={{ fontSize: '16px', color: '#21383B', margin: 0, lineHeight: '1.6', maxWidth: '210px', fontFamily: 'Arial, Helvetica, sans-serif', textAlign: 'center' }}>
                Ask me anything — from KB lookups to drafting replies, I've got you covered.
              </p>
            </div>
          )
        ) : (
          messages.map(msg => <ChatBubble key={msg.id} msg={msg} reactive={reactiveWelcome} />)
        )}
        <div ref={bottomRef} />
      </div>

      {/* Quick actions */}
      <div style={{ flexShrink: 0, padding: '8px 16px 0', backgroundColor: '#FFFFFF', borderTop: '1px solid #E6F1FB', display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
        <button
          onClick={fetchCases}
          disabled={loading}
          style={{
            display: 'inline-flex', alignItems: 'center', gap: '6px',
            fontSize: '13px', fontWeight: '600', color: loading ? '#D5E3EF' : '#21383B',
            backgroundColor: '#FFFFFF', border: '1px solid #D5E3EF',
            borderRadius: '16px', padding: '5px 12px', cursor: loading ? 'not-allowed' : 'pointer',
            fontFamily: 'Arial,Helvetica,sans-serif',
            transition: 'border-color 0.15s, background 0.15s',
          }}
          onMouseEnter={e => { if (!loading) { e.currentTarget.style.borderColor = '#126C68'; e.currentTarget.style.backgroundColor = '#E6F1FB' } }}
          onMouseLeave={e => { e.currentTarget.style.borderColor = '#D5E3EF'; e.currentTarget.style.backgroundColor = '#FFFFFF' }}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" style={{ color: loading ? '#D5E3EF' : '#126C68' }}>
            <path fillRule="evenodd" clipRule="evenodd" d="M4 4C4 2.89543 4.89543 2 6 2H14C14.2652 2 14.5196 2.10536 14.7071 2.29289L19.7071 7.29289C19.8946 7.48043 20 7.73478 20 8V20C20 21.1046 19.1046 22 18 22H6C4.89543 22 4 21.1046 4 20V4ZM13 4H6V20H18V9H14C13.4477 9 13 8.55228 13 8V4ZM15 5.41421L16.5858 7H15V5.41421ZM8 12C8 11.4477 8.44772 11 9 11H15C15.5523 11 16 11.4477 16 12C16 12.5523 15.5523 13 15 13H9C8.44772 13 8 12.5523 8 12ZM8 16C8 15.4477 8.44772 15 9 15H13C13.5523 15 14 15.4477 14 16C14 16.5523 13.5523 17 13 17H9C8.44772 17 8 16.5523 8 16Z"/>
          </svg>
          Fetch Cases
        </button>
      </div>

      {/* Input bar */}
      <div style={{
        flexShrink: 0, padding: '12px 16px',
        borderTop: '1px solid #E6F1FB',
        backgroundColor: '#FFFFFF',
        display: 'flex', alignItems: 'center', gap: '8px',
      }}>
        <div style={{
          flex: 1, display: 'flex', alignItems: 'center',
          backgroundColor: '#FFFFFF',
          border: '1px solid #DEE2E5',
          borderRadius: '64px',
          padding: '8px 16px',
          boxShadow: 'none',
          transition: 'border-color 0.15s',
        }}>
          <input
            ref={inputRef}
            value={text}
            onChange={e => setText(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() } }}
            onFocus={e => { e.currentTarget.closest('div').style.borderColor = '#126C68'; e.currentTarget.style.fontStyle = 'normal' }}
            onBlur={e => { e.currentTarget.closest('div').style.borderColor = '#DEE2E5'; if (!e.currentTarget.value) e.currentTarget.style.fontStyle = 'italic' }}
            placeholder="Ask me anything..."
            style={{
              flex: 1, border: 'none', outline: 'none',
              backgroundColor: 'transparent',
              fontSize: '14px', color: text ? '#21383B' : '#475E75',
              fontStyle: text ? 'normal' : 'italic',
              fontFamily: 'Arial, Helvetica, sans-serif',
              lineHeight: '24px', padding: 0,
            }}
          />
        </div>
        {/* Send button — always visible outside the pill */}
        <button
          onClick={send}
          disabled={loading}
          style={{
            width: '36px', height: '36px', borderRadius: '50%', flexShrink: 0,
            backgroundColor: loading ? '#D5E3EF' : '#126C68',
            border: 'none',
            cursor: loading ? 'not-allowed' : 'pointer',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            color: '#FFFFFF',
            transition: 'background 0.15s',
          }}
        >
          <SendIcon />
        </button>
      </div>
    </div>
  )
}

/* ─────────────────────────────────────────────────────────────
   CALL SUMMARY TAB
───────────────────────────────────────────────────────────── */
function CopySummaryButton({ text }) {
  const [copied, setCopied] = useState(false)
  return (
    <button
      onClick={() => navigator.clipboard.writeText(text).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000) })}
      style={{ fontSize: '11px', fontWeight: '700', color: copied ? '#A8E6C3' : 'rgba(255,255,255,0.85)', background: 'none', border: '1px solid rgba(255,255,255,0.4)', borderRadius: '4px', padding: '1px 8px', cursor: 'pointer', fontFamily: 'Arial,Helvetica,sans-serif' }}
    >{copied ? '✓ Copied' : 'Copy'}</button>
  )
}

function SummaryOutput({ summary }) {
  const font = 'Arial, Helvetica, sans-serif'

  // Parse our specific format: KEY: value lines and - bullet lines
  const blocks = []
  let currentBlock = null

  for (const rawLine of summary.split('\n')) {
    const line = rawLine.trim()
    if (!line) continue

    // "KEY: value" or "KEY:" (header with value on next lines)
    const kvMatch = line.match(/^([A-Z][A-Z\s]+?):\s*(.*)$/)
    if (kvMatch) {
      currentBlock = { label: kvMatch[1].trim(), value: kvMatch[2].trim(), bullets: [] }
      blocks.push(currentBlock)
    } else if (line.startsWith('-') && currentBlock) {
      currentBlock.bullets.push(line.replace(/^-\s*/, ''))
    } else if (currentBlock) {
      if (!currentBlock.value) currentBlock.value = line
    }
  }

  if (blocks.length === 0) {
    return (
      <pre style={{ margin: 0, fontSize: '13px', lineHeight: '1.6', color: '#21383B', fontFamily: font, whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
        {summary}
      </pre>
    )
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', animation: 'fadeSlideIn 0.22s ease both' }}>
      {blocks.map((block, i) => (
        <div key={i} style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
          <span style={{ fontSize: '11px', fontWeight: '700', color: '#126C68', textTransform: 'uppercase', letterSpacing: '0.05em', fontFamily: font }}>
            {block.label}
          </span>
          {block.value && (
            <p style={{ fontSize: '13px', color: '#21383B', margin: 0, lineHeight: '1.6', fontFamily: font }}>{block.value}</p>
          )}
          {block.bullets.map((b, j) => (
            <p key={j} style={{ fontSize: '13px', color: '#21383B', margin: '1px 0 0 10px', lineHeight: '1.5', fontFamily: font }}>
              · {b}
            </p>
          ))}
        </div>
      ))}
    </div>
  )
}

function SummaryLoading() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 14px', backgroundColor: '#E6F1FB', borderRadius: '10px' }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
          {[0, 150, 300].map(d => (
            <span key={d} style={{
              width: '6px', height: '6px', borderRadius: '50%',
              backgroundColor: '#126C68', display: 'inline-block',
              animation: 'bounce-dot 1s ease-in-out infinite',
              animationDelay: `${d}ms`,
            }} />
          ))}
        </span>
        <span style={{ fontSize: '17px', color: '#126C68', fontWeight: '600' }}>Generating summary…</span>
      </div>
      {[90, 70, 80, 55].map((w, i) => (
        <div key={i} style={{
          height: '14px', width: `${w}%`, borderRadius: '6px',
          background: 'linear-gradient(90deg, #E6F1FB 0%, #E6F1FB 50%, #E6F1FB 100%)',
          backgroundSize: '200% 100%',
          animation: `shimmer 1.4s ease-in-out ${i * 100}ms infinite`,
        }} />
      ))}
    </div>
  )
}

function readInitialTab() {
  const t = new URLSearchParams(window.location.search).get('tab')
  return (t === 'actions' || t === 'ask') ? t : 'actions'
}

/* ─────────────────────────────────────────────────────────────
   CASES TAB
───────────────────────────────────────────────────────────── */
const STATUS_COLORS = {
  default:       { bg: '#E6F1FB', color: '#677D7E', border: '#D5E3EF' },
  open:          { bg: '#E6F1FB', color: '#126C68', border: '#D5E3EF' },
  'in progress': { bg: '#FFF4E5', color: '#DD6100', border: '#FFCB8A' },
  resolved:      { bg: '#F1FAF2', color: '#107E3E', border: '#8BB552' },
  closed:        { bg: '#E6F1FB', color: '#677D7E', border: '#D5E3EF' },
}
function caseStatusColors(s) { return STATUS_COLORS[(s ?? '').toLowerCase()] ?? STATUS_COLORS.default }

function CaseStatusBadge({ status }) {
  const c = caseStatusColors(status)
  return <span style={{ fontSize: '11px', fontWeight: '700', color: c.color, backgroundColor: c.bg, border: `1px solid ${c.border}`, borderRadius: '3px', padding: '1px 6px', whiteSpace: 'nowrap' }}>{status || '—'}</span>
}

function caseFormatDate(iso) { return iso ? new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : '—' }

function CaseSpinner() {
  return <span style={{ display: 'inline-block', width: '11px', height: '11px', border: '2px solid #D5E3EF', borderTopColor: '#126C68', borderRadius: '50%', animation: 'spin 0.7s linear infinite', flexShrink: 0 }} />
}

function CaseCard({ caseItem, onSelect }) {
  const priorityColor = caseItem.priority === 'High' || caseItem.priority === 'Immediate'
    ? { bg: 'rgba(170,8,8,0.1)', text: '#6C0505' }
    : caseItem.priority === 'Normal'
    ? { bg: 'rgba(18,108,104,0.1)', text: '#00144A' }
    : { bg: '#E6F1FB', text: '#677D7E' }

  return (
    <div
      onClick={() => onSelect(caseItem.id)}
      style={{
        backgroundColor: '#FFFFFF',
        borderRadius: '8px',
        boxShadow: '0 2px 8px rgba(33,56,59,0.25)',
        padding: '16px',
        cursor: 'pointer',
        transition: 'box-shadow 0.15s',
        animation: 'slideInFromRight 0.2s ease both',
        display: 'flex',
        flexDirection: 'column',
        gap: '8px',
      }}
      onMouseEnter={e => { e.currentTarget.style.boxShadow = '0 4px 16px rgba(33,56,59,0.35)' }}
      onMouseLeave={e => { e.currentTarget.style.boxShadow = '0 2px 8px rgba(33,56,59,0.25)' }}
    >
      {/* Top row: icon + title/id + status */}
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: '16px' }}>
        {/* Case icon */}
        <div style={{ width: '40px', height: '40px', flexShrink: 0 }}>
          <img src="/case-glyph.png" alt="" style={{ width: '40px', height: '40px' }} />
        </div>

        {/* Title + id + priority */}
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '4px', marginBottom: '2px' }}>
            <span style={{ fontSize: '16px', fontWeight: '700', color: '#21383B', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {caseItem.subject || '—'}
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '14px', color: '#677D7E' }}>{caseItem.caseId}</span>
            {caseItem.priority && (
              <>
                <span style={{ width: '4px', height: '4px', borderRadius: '50%', backgroundColor: '#677D7E', display: 'inline-block', flexShrink: 0 }} />
                <span style={{
                  fontSize: '11px', fontWeight: '700', textTransform: 'uppercase',
                  color: priorityColor.text, backgroundColor: priorityColor.bg,
                  padding: '0 8px', borderRadius: '8px', lineHeight: '16px',
                }}>
                  {caseItem.priority}
                </span>
              </>
            )}
          </div>
          {/* Account */}
          {caseItem.account && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '4px' }}>
              <div style={{
                width: '24px', height: '24px', borderRadius: '50%',
                backgroundColor: 'rgba(18,108,104,0.1)',
                display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
              }}>
                <span style={{ fontSize: '9px', fontWeight: '700', color: '#00144A' }}>
                  {caseItem.account.slice(0, 2).toUpperCase()}
                </span>
              </div>
              <span style={{ fontSize: '14px', fontWeight: '700', color: '#21383B' }}>{caseItem.account}</span>
            </div>
          )}
        </div>

        {/* Status badge */}
        <CaseStatusBadge status={caseItem.status} />
      </div>

      {/* Bottom row: created date */}
      {caseItem.createdAt && (
        <div style={{ display: 'flex', alignItems: 'center' }}>
          <span style={{ fontSize: '14px', fontWeight: '400', color: '#21383B', lineHeight: '24px', fontFamily: 'Arial, Helvetica, sans-serif' }}>
            Created On: {caseFormatDate(caseItem.createdAt)}
          </span>
        </div>
      )}
    </div>
  )
}

function CaseFieldRow({ label, value }) {
  const font = 'Arial, Helvetica, sans-serif'
  return (
    <div style={{ display: 'flex', alignItems: 'center', borderBottom: '1px solid #E6F1FB', padding: '6px 16px', minHeight: '40px', backgroundColor: '#FFFFFF' }}>
      <span style={{ fontSize: '14px', fontWeight: '700', color: '#677D7E', fontFamily: font, lineHeight: '24px', width: '140px', flexShrink: 0 }}>{label}</span>
      <span style={{ fontSize: '14px', fontWeight: '400', color: '#21383B', fontFamily: font, lineHeight: '24px' }}>{value || '—'}</span>
    </div>
  )
}

function CaseUpdateForm({ caseItem, onUpdate, isMutating, error }) {
  const [open, setOpen] = useState(false)
  const [status, setStatus] = useState('')
  const [priority, setPriority] = useState('')
  const [description, setDescription] = useState(caseItem.description || '')

  const font = 'Arial, Helvetica, sans-serif'
  const labelStyle = { fontSize: '14px', fontWeight: '700', color: '#677D7E', fontFamily: font, lineHeight: '24px' }
  const selectArrow = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%23556B82' stroke-width='2.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='6 9 12 15 18 9'/%3E%3C/svg%3E")`
  const inputStyle = {
    width: '100%', boxSizing: 'border-box',
    fontSize: '14px', fontWeight: '400', color: '#21383B',
    fontFamily: font, lineHeight: '24px',
    padding: '7px 12px', height: '40px',
    backgroundColor: '#FFFFFF',
    borderTop: '1px solid #D5E3EF',
    borderLeft: '1px solid #D5E3EF',
    borderRight: '1px solid #D5E3EF',
    borderBottom: '1px solid #677D7E',
    borderRadius: '4px',
    outline: 'none',
  }
  const selectStyle = {
    ...inputStyle,
    appearance: 'none', WebkitAppearance: 'none',
    paddingRight: '36px',
    backgroundImage: selectArrow,
    backgroundRepeat: 'no-repeat',
    backgroundPosition: 'right 12px center',
    cursor: 'pointer',
  }
  const onFocus = e => { e.currentTarget.style.borderBottomColor = '#126C68' }
  const onBlur  = e => { e.currentTarget.style.borderBottomColor = '#677D7E' }

  if (!open) return (
    <div style={{ padding: '4px 16px' }}>
      <button onClick={() => setOpen(true)} style={{
        width: '100%', height: '40px', padding: '8px 16px',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        fontSize: '14px', fontWeight: '700', color: '#FFFFFF',
        fontFamily: font,
        backgroundColor: '#126C68',
        border: 'none', borderRadius: '8px', cursor: 'pointer',
        transition: 'background 0.15s',
      }}
        onMouseEnter={e => { e.currentTarget.style.backgroundColor = '#126C68' }}
        onMouseLeave={e => { e.currentTarget.style.backgroundColor = '#126C68' }}
      >Edit Case</button>
    </div>
  )

  const handleSubmit = (e) => {
    e.preventDefault()
    const patch = {}
    if (status) patch.status = status
    if (priority) patch.priority = priority
    if (description !== caseItem.description) patch.description = { noteId: caseItem.descriptionNoteId ?? caseItem.id, content: description }
    if (Object.keys(patch).length > 0) onUpdate(caseItem.id, caseItem.etag, patch)
    else setOpen(false)
  }

  return (
    <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '0' }}>
      <div style={{ padding: '4px 16px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
        <label style={labelStyle}>Status</label>
        <select value={status} onChange={e => setStatus(e.target.value)} style={selectStyle} onFocus={onFocus} onBlur={onBlur}>
          <option value="">— unchanged —</option>
          <option value="E0001">Open</option>
          <option value="E0002">In Progress</option>
          <option value="E0003">Resolved</option>
          <option value="E0004">Closed</option>
        </select>
      </div>
      <div style={{ padding: '4px 16px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
        <label style={labelStyle}>Priority</label>
        <select value={priority} onChange={e => setPriority(e.target.value)} style={selectStyle} onFocus={onFocus} onBlur={onBlur}>
          <option value="">— unchanged —</option>
          <option value="02">High</option>
          <option value="03">Normal</option>
        </select>
      </div>
      <div style={{ padding: '4px 16px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
        <label style={labelStyle}>Description</label>
        <textarea value={description} onChange={e => setDescription(e.target.value)} rows={3}
          style={{ ...inputStyle, height: 'auto', resize: 'vertical', lineHeight: '1.5' }}
          onFocus={onFocus} onBlur={onBlur} />
      </div>
      {error && <p style={{ fontSize: '13px', color: '#BB0000', margin: '0 16px' }}>⚠ {error}</p>}
      <div style={{ padding: '6px 12px', borderTop: '1px solid #D5E3EF', display: 'flex', gap: '8px' }}>
        <button type="button" onClick={() => setOpen(false)} style={{
          flex: 1, height: '40px', padding: '8px 16px',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: '14px', fontWeight: '700', color: '#126C68',
          fontFamily: font,
          backgroundColor: 'transparent',
          border: 'none', borderRadius: '8px', cursor: 'pointer',
          transition: 'background 0.15s',
        }}
          onMouseEnter={e => { e.currentTarget.style.backgroundColor = '#EAECEE'; e.currentTarget.style.border = '1px solid #D5E3EF' }}
          onMouseLeave={e => { e.currentTarget.style.backgroundColor = 'transparent'; e.currentTarget.style.border = 'none' }}
        >Cancel</button>
        <button type="submit" disabled={isMutating} style={{
          flex: 1, height: '40px', padding: '8px 16px',
          display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px',
          fontSize: '14px', fontWeight: '700',
          fontFamily: font,
          borderRadius: '8px', cursor: isMutating ? 'not-allowed' : 'pointer',
          transition: 'background 0.15s',
          ...(isMutating
            ? { color: '#677D7E', backgroundColor: '#FFFFFF', borderTop: '1px solid #D5E3EF', borderLeft: '1px solid #D5E3EF', borderRight: '1px solid #D5E3EF', borderBottom: '1px solid #677D7E', opacity: 0.5 }
            : { color: '#FFFFFF', backgroundColor: '#126C68', border: 'none' }
          ),
        }}
          onMouseEnter={e => { if (!isMutating) e.currentTarget.style.backgroundColor = '#126C68' }}
          onMouseLeave={e => { if (!isMutating) e.currentTarget.style.backgroundColor = '#126C68' }}
        >
          {isMutating && <CaseSpinner />}{isMutating ? 'Saving…' : 'Save'}
        </button>
      </div>
    </form>
  )
}

function CasesTab({ caseStore }) {
  const [inputValue, setInputValue] = useState('')

  return (
    <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
      {caseStore.selectedCase ? (
        <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', animation: 'slideInFromRight 0.2s ease both' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '8px 12px', borderBottom: '1px solid #D5E3EF', backgroundColor: '#E6F1FB' }}>
            <button onClick={() => caseStore.setSelectedCase(null)} style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '16px', fontWeight: '600', color: '#126C68', background: 'none', border: 'none', cursor: 'pointer', padding: '2px 0' }}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
              Back
            </button>
            <span style={{ fontSize: '13px', fontWeight: '700', color: '#677D7E' }}>{caseStore.selectedCase.caseId}</span>
            <CaseStatusBadge status={caseStore.selectedCase.status} />
          </div>
          <CaseFieldRow label="Subject"     value={caseStore.selectedCase.subject} />
          <CaseFieldRow label="Case Type"   value={caseStore.selectedCase.caseType} />
          <CaseFieldRow label="Priority"    value={caseStore.selectedCase.priority} />
          <CaseFieldRow label="Account"     value={caseStore.selectedCase.account} />
          <CaseFieldRow label="Created"     value={caseFormatDate(caseStore.selectedCase.createdAt)} />
          <CaseFieldRow label="Updated"     value={caseFormatDate(caseStore.selectedCase.updatedAt)} />
          {caseStore.selectedCase.description && <CaseFieldRow label="Description" value={caseStore.selectedCase.description} />}
          <CaseUpdateForm caseItem={caseStore.selectedCase} onUpdate={caseStore.updateCase} isMutating={caseStore.isMutating} error={caseStore.error} />
        </div>
      ) : (
        <>
          <form onSubmit={e => { e.preventDefault(); caseStore.searchCases(inputValue) }}
            style={{ display: 'flex', gap: '8px', padding: '8px 12px', borderBottom: '1px solid #D5E3EF', backgroundColor: '#E6F1FB', flexShrink: 0 }}>
            <input value={inputValue} onChange={e => setInputValue(e.target.value)} placeholder="Search cases…"
              style={{
                flex: 1, height: '40px',
                fontSize: '14px', fontStyle: 'italic', color: inputValue ? '#21383B' : '#677D7E',
                fontFamily: 'Arial, Helvetica, sans-serif',
                padding: '7px 12px',
                backgroundColor: '#FFFFFF',
                borderTop: '1px solid #D5E3EF',
                borderLeft: '1px solid #D5E3EF',
                borderRight: '1px solid #D5E3EF',
                borderBottom: '1px solid #677D7E',
                borderRadius: '4px',
                outline: 'none',
              }}
              onFocus={e => { e.currentTarget.style.fontStyle = 'normal'; e.currentTarget.style.borderBottomColor = '#126C68' }}
              onBlur={e => { if (!e.currentTarget.value) e.currentTarget.style.fontStyle = 'italic'; e.currentTarget.style.borderBottomColor = '#677D7E' }}
            />
            <button type="submit" disabled={caseStore.isListLoading}
              style={{
                width: '36px', height: '36px', borderRadius: '50%', flexShrink: 0,
                backgroundColor: caseStore.isListLoading ? '#D5E3EF' : '#126C68',
                border: 'none',
                cursor: caseStore.isListLoading ? 'not-allowed' : 'pointer',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                color: '#FFFFFF',
                transition: 'background 0.15s',
                alignSelf: 'center',
              }}>
              {caseStore.isListLoading
                ? <CaseSpinner />
                : <svg width="16" height="16" viewBox="0 0 24 24" fill="none"><path fillRule="evenodd" clipRule="evenodd" d="M10.8889 2C5.97969 2 2 5.97969 2 10.8889C2 15.7981 5.97969 19.7778 10.8889 19.7778C12.943 19.7778 14.8344 19.081 16.3396 17.911L20.1032 21.6746C20.5371 22.1085 21.2407 22.1085 21.6746 21.6746C22.1085 21.2407 22.1085 20.5371 21.6746 20.1032L17.911 16.3396C19.081 14.8344 19.7778 12.943 19.7778 10.8889C19.7778 5.97969 15.7981 2 10.8889 2ZM4.22223 10.8889C4.22223 7.207 7.207 4.22223 10.8889 4.22223C14.5708 4.22223 17.5556 7.207 17.5556 10.8889C17.5556 14.5708 14.5708 17.5556 10.8889 17.5556C7.207 17.5556 4.22223 14.5708 4.22223 10.8889Z" fill="currentColor"/></svg>
              }
            </button>
          </form>
          <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '8px 10px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
            {caseStore.error && <p style={{ fontSize: '14px', color: '#BB0000', margin: 0 }}>⚠ {caseStore.error}</p>}
            {!caseStore.isListLoading && caseStore.cases.length === 0 && !caseStore.error && (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '32px 16px', gap: '8px', textAlign: 'center' }}>
                <p style={{ fontSize: '16px', color: '#21383B', margin: 0, fontFamily: 'Arial, Helvetica, sans-serif', textAlign: 'center' }}>Type a keyword to find a case, or search with no input to see recent ones.</p>
              </div>
            )}
            {caseStore.isListLoading && [80, 60, 70].map((h, i) => (
              <div key={i} style={{ height: `${h}px`, borderRadius: '3px', background: 'linear-gradient(90deg, #E6F1FB 0%, #E6F1FB 50%, #E6F1FB 100%)', backgroundSize: '200% 100%', animation: `shimmer 1.4s ease-in-out ${i * 150}ms infinite` }} />
            ))}
            {!caseStore.isListLoading && caseStore.cases.map(c => (
              <CaseCard key={c.id} caseItem={c} onSelect={id => caseStore.fetchCase(id)} />
            ))}
            {!caseStore.isListLoading && caseStore.cases.length > 0 && (
              <p style={{ fontSize: '12px', color: '#677D7E', textAlign: 'center', margin: '4px 0 0' }}>{caseStore.cases.length} of {caseStore.totalCount} cases</p>
            )}
          </div>
        </>
      )}
    </div>
  )
}

export function TandemPanel({ finalMessages, allMessages = [], callEnded = false, callContext = {}, onClearSuggestions }) {
  const caseStore = useCases(finalMessages)
  return <section className="tandem-assist-shelf" id="assist-shelf" aria-label="AI Agent Assist contextual assistance"><SmartActionsTab finalMessages={finalMessages} allMessages={allMessages} callEnded={callEnded} caseStore={caseStore} callContext={callContext} onClearSuggestions={onClearSuggestions} /></section>
}
