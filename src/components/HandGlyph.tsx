import { HAND_CONNECTIONS } from '../vision/landmarks.ts'
import './HandGlyph.css'

interface Props {
  /** The 21 hand points, fitted to a 100 by 100 box. */
  points: ReadonlyArray<readonly [number, number]>
  /** Points drawn larger, in the pose's color (the fingertip that draws or points). */
  tips?: readonly number[]
  className?: string
}

/** A hand pose drawn like the live overlay. Decorative: the words beside it explain it. */
export function HandGlyph({ points, tips = [], className }: Props) {
  const bones = HAND_CONNECTIONS.map(([a, b]) => `M${points[a][0]} ${points[a][1]}L${points[b][0]} ${points[b][1]}`).join(
    '',
  )
  return (
    <svg
      className={className ? `glyph ${className}` : 'glyph'}
      viewBox="0 0 100 100"
      aria-hidden="true"
      focusable="false"
    >
      <path className="glyph__bones" d={bones} />
      {points.map(([x, y], i) =>
        tips.includes(i) ? null : <circle key={i} className="glyph__joint" cx={x} cy={y} r={2.8} />,
      )}
      {tips.map((i) => (
        <circle key={`tip${i}`} className="glyph__tip" cx={points[i][0]} cy={points[i][1]} r={6} />
      ))}
    </svg>
  )
}
