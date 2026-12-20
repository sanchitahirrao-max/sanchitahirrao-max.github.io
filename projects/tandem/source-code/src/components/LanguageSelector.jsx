const LANGUAGES = [
  { code: 'fr', label: 'French',  flag: '🇫🇷' },
  { code: 'de', label: 'German',  flag: '🇩🇪' },
  { code: 'en', label: 'English', flag: '🇬🇧' },
  { code: 'off', label: 'Off',   flag: '🚫' },
]

export function LanguageSelector({ value, onChange, disabled }) {
  const selected = LANGUAGES.find(l => l.code === value) ?? LANGUAGES[0]
  const isOff = value === 'off'

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
      <span style={{ fontSize: '14px', color: '#61718A', fontWeight: '600', whiteSpace: 'nowrap' }}>
        Auto-Translate:
      </span>
      <div style={{ position: 'relative', display: 'inline-flex', alignItems: 'center' }}>
        <span style={{
          position: 'absolute', left: '7px', fontSize: '13px', lineHeight: 1,
          pointerEvents: 'none', zIndex: 1,
        }}>
          {selected.flag}
        </span>
        <select
          value={value}
          onChange={e => onChange(e.target.value)}
          disabled={disabled}
          style={{
            appearance: 'none', WebkitAppearance: 'none',
            paddingLeft: '26px', paddingRight: '22px', paddingTop: '3px', paddingBottom: '3px',
            fontSize: '14px', fontWeight: '600',
            color: isOff ? '#61718A' : '#17243E',
            backgroundColor: '#FFFFFF',
            border: '1px solid #CCD8EA',
            borderRadius: '3px',
            cursor: disabled ? 'not-allowed' : 'pointer',
            opacity: disabled ? 0.5 : 1,
            outline: 'none',
            fontFamily: 'inherit',
          }}
          onFocus={e => { e.currentTarget.style.borderColor = '#163A6F' }}
          onBlur={e => { e.currentTarget.style.borderColor = '#CCD8EA' }}
        >
          {LANGUAGES.map(lang => (
            <option key={lang.code} value={lang.code}>
              {lang.label}
            </option>
          ))}
        </select>
        <svg
          style={{ position: 'absolute', right: '6px', pointerEvents: 'none' }}
          width="10" height="10" viewBox="0 0 24 24" fill="none"
          stroke="#61718A" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"
        >
          <polyline points="6 9 12 15 18 9"/>
        </svg>
      </div>
    </div>
  )
}
