import { POSE_GLYPHS } from '../../gestures/poseGlyphs.ts'
import { HAND_CONNECTIONS, Landmark } from '../../vision/landmarks.ts'

type GuideMode = keyof typeof POSE_GLYPHS

const gestures: ReadonlyArray<{ mode: GuideMode; action: string; how: string; tips: readonly number[] }> = [
  { mode: 'draw', action: 'Draw', how: 'Index finger up', tips: [Landmark.INDEX_TIP] },
  {
    mode: 'select',
    action: 'Point and press',
    how: 'Two fingers up. Hold still on a button to press it',
    tips: [Landmark.INDEX_TIP],
  },
  { mode: 'pause', action: 'Pause', how: 'Open hand', tips: [] },
  { mode: 'command', action: 'Clear', how: 'Hold a fist until the ring fills', tips: [] },
]

/** How to use DrawAir, shown while no hand is in view. */
export function GestureGuide() {
  return (
    <section className="guide glass" aria-labelledby="guide-title">
      <h2 id="guide-title" className="guide__title">
        Raise your hand, about an arm’s length from the camera
      </h2>
      <ul className="guide__list">
        {gestures.map((g) => (
          <li key={g.mode} className={`guide__item guide__item--${g.mode}`}>
            <HandGlyph points={POSE_GLYPHS[g.mode]} tips={g.tips} />
            <p>
              <strong>{g.action}</strong>
              <span>{g.how}</span>
            </p>
          </li>
        ))}
      </ul>
    </section>
  )
}

function HandGlyph({ points, tips }: { points: ReadonlyArray<readonly [number, number]>; tips: readonly number[] }) {
  const bones = HAND_CONNECTIONS.map(([a, b]) => `M${points[a][0]} ${points[a][1]}L${points[b][0]} ${points[b][1]}`).join(
    '',
  )
  return (
    <svg className="glyph" viewBox="0 0 100 100" aria-hidden="true" focusable="false">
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
