export function TandemIcon({ size = 24, color = '#163A6F' }) {
  const isLight = ['#fff', '#ffffff', 'white'].includes(color.toLowerCase())
  const foreground = isLight ? '#163A6F' : '#FFFFFF'

  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true" style={{ flexShrink: 0 }}>
      <rect x="1" y="1" width="30" height="30" rx="8" fill={color} />
      <path
        fill={foreground}
        d="M8.75 6.5h14.5A3.75 3.75 0 0 1 27 10.25v6.5a3.75 3.75 0 0 1-3.75 3.75h-5.7l-4.45 3.63a1 1 0 0 1-1.63-.77V20.5H8.75A3.75 3.75 0 0 1 5 16.75v-6.5A3.75 3.75 0 0 1 8.75 6.5Z"
      />
      <path
        fill={color}
        fillRule="evenodd"
        d="m10.3 17.6 4.15-8.1h3.1l4.15 8.1h-3.05l-.68-1.5h-3.94l-.68 1.5H10.3Zm4.73-3.7h1.94L16 11.7l-.97 2.2Z"
        clipRule="evenodd"
      />
    </svg>
  )
}
