import { useId } from 'react'

/** DrawAir's mark: a stroke drawn in the air, ending at a fingertip. Decorative. */
export function LogoMark({ size = 32 }: { size?: number }) {
  const gradient = useId()
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={gradient} x1="0" y1="0" x2="32" y2="32" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#6A4CFF" />
          <stop offset="1" stopColor="#22D3EE" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="9" fill={`url(#${gradient})`} />
      <path
        d="M7.5 21.5c2.6-6.4 5.6-9.4 8-8.2 2.2 1.1-.6 6.3 1.9 6.6 2.1.3 4-3.6 5.6-8.4"
        fill="none"
        stroke="#fff"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="23" cy="11.5" r="3.4" fill="#0A0E27" stroke="#fff" strokeWidth="2" />
    </svg>
  )
}
