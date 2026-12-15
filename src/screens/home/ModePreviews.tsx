// Small pictures of the two modes for the home page. Decorative: the cards
// they sit in say the same in words.

import { useId } from 'react'

/** A few lines in the ink colors, with the color choices beside them. */
export function DrawPreview() {
  const id = useId()
  return (
    <svg className="preview" viewBox="0 0 320 168" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={`${id}-a`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#6A4CFF" />
          <stop offset="1" stopColor="#22D3EE" />
        </linearGradient>
      </defs>
      <rect className="preview__surface" x="1" y="1" width="318" height="166" rx="18" />
      <path
        d="M34 118c18-46 44-70 66-58s4 52 28 52 30-62 58-70"
        fill="none"
        stroke={`url(#${id}-a)`}
        strokeWidth="7"
        strokeLinecap="round"
      />
      <path d="M128 138c22-8 46-10 70-4" fill="none" stroke="#F472B6" strokeWidth="5" strokeLinecap="round" />
      <circle cx="232" cy="58" r="20" fill="none" stroke="#FBBF24" strokeWidth="5" />
      <g className="preview__tools">
        <rect x="272" y="22" width="34" height="124" rx="12" />
        <circle cx="289" cy="42" r="8" fill="#22D3EE" />
        <circle cx="289" cy="66" r="8" fill="#A78BFA" />
        <circle cx="289" cy="90" r="8" fill="#F472B6" />
        <circle cx="289" cy="114" r="8" fill="#34D399" />
        <circle cx="289" cy="134" r="3" fill="#fff" />
      </g>
    </svg>
  )
}

/** An O being written in the box, and HELLO in the text bar with its guesses. */
export function WritePreview() {
  return (
    <div className="write-preview" aria-hidden="true">
      <svg className="preview preview--box" viewBox="0 0 120 120" focusable="false">
        <rect className="preview__surface" x="1" y="1" width="118" height="118" rx="16" />
        <g className="preview__corners" fill="none" strokeWidth="3" strokeLinecap="round">
          <path d="M14 34V24a10 10 0 0 1 10-10h10" />
          <path d="M86 14h10a10 10 0 0 1 10 10v10" />
          <path d="M106 86v10a10 10 0 0 1-10 10H86" />
          <path d="M34 106H24a10 10 0 0 1-10-10V86" />
        </g>
        <path
          d="M62 32c-17-2-28 12-28 29s11 28 26 28 27-12 26-29-10-27-26-28"
          fill="none"
          stroke="#22D3EE"
          strokeWidth="6"
          strokeLinecap="round"
        />
      </svg>
      <div className="write-preview__panel">
        <div className="write-preview__chips">
          <span className="write-preview__chip write-preview__chip--on">O</span>
          <span className="write-preview__chip">D</span>
          <span className="write-preview__chip">Q</span>
        </div>
        <p className="write-preview__text">
          HELL<span className="write-preview__new">O</span>
          <span className="write-preview__caret" />
        </p>
      </div>
    </div>
  )
}
