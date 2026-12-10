import { useId } from 'react'
import { HAND_CONNECTIONS, Landmark } from '../../vision/landmarks.ts'

// A right hand in the drawing pose (index finger up, the others folded), in
// the same style as the live overlay. The 21 points are real MediaPipe output
// for a photo of a pointing hand, scaled and mirrored like the default view.
const HAND: ReadonlyArray<readonly [number, number]> = [
  [270, 430], // wrist
  [238, 385], [219, 330], [246, 297], [289, 295], // thumb
  [274, 264], [270, 202], [268, 165], [272, 130], // index
  [315, 281], [301, 253], [280, 307], [282, 327], // middle
  [346, 306], [332, 289], [306, 336], [309, 349], // ring
  [374, 336], [360, 317], [336, 345], [336, 358], // little
]

// The stroke the fingertip has just drawn, ending at the fingertip.
const STROKE = 'M 46 392 C 24 280, 70 186, 136 164 S 238 168, 222 224 S 128 240, 146 172 S 226 102, 272 130'

/** Decorative illustration for the home page hero. Hidden from screen readers. */
export function HeroArt() {
  const id = useId()
  const tip = HAND[Landmark.INDEX_TIP]
  return (
    <svg className="hero-art" viewBox="0 0 420 480" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={`${id}-stroke`} x1="46" y1="392" x2="272" y2="130" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#6A4CFF" stopOpacity="0.15" />
          <stop offset="0.55" stopColor="#6A4CFF" />
          <stop offset="1" stopColor="#22D3EE" />
        </linearGradient>
        <radialGradient id={`${id}-glow`} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#6A4CFF" stopOpacity="0.35" />
          <stop offset="1" stopColor="#6A4CFF" stopOpacity="0" />
        </radialGradient>
        <filter id={`${id}-blur`} x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="6" />
        </filter>
      </defs>
      <circle cx="230" cy="250" r="210" fill={`url(#${id}-glow)`} />
      <path
        d={STROKE}
        fill="none"
        stroke={`url(#${id}-stroke)`}
        strokeWidth="14"
        strokeLinecap="round"
        filter={`url(#${id}-blur)`}
        opacity="0.6"
      />
      <path d={STROKE} fill="none" stroke={`url(#${id}-stroke)`} strokeWidth="7" strokeLinecap="round" />
      <g stroke="rgba(10,14,39,0.6)" strokeWidth="6" strokeLinecap="round">
        {HAND_CONNECTIONS.map(([a, b]) => (
          <line key={`o${a}-${b}`} x1={HAND[a][0]} y1={HAND[a][1]} x2={HAND[b][0]} y2={HAND[b][1]} />
        ))}
      </g>
      <g stroke="rgba(255,255,255,0.92)" strokeWidth="3" strokeLinecap="round">
        {HAND_CONNECTIONS.map(([a, b]) => (
          <line key={`b${a}-${b}`} x1={HAND[a][0]} y1={HAND[a][1]} x2={HAND[b][0]} y2={HAND[b][1]} />
        ))}
      </g>
      <g fill="#fff" stroke="rgba(10,14,39,0.6)" strokeWidth="2">
        {HAND.map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r="4.5" />
        ))}
      </g>
      <circle cx={tip[0]} cy={tip[1]} r="14" fill="none" stroke="#22D3EE" strokeWidth="4" />
      <circle cx={tip[0]} cy={tip[1]} r="5" fill="#22D3EE" />
      <g transform={`translate(${HAND[Landmark.WRIST][0] - 30} ${HAND[Landmark.WRIST][1] + 14})`}>
        <rect width="60" height="26" rx="13" fill="rgba(10,14,39,0.85)" stroke="rgba(255,255,255,0.28)" />
        <text x="30" y="17.5" textAnchor="middle" fill="#fff" fontSize="13" fontWeight="600">
          Right
        </text>
      </g>
    </svg>
  )
}
