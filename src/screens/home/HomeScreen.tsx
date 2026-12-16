import {
  ArrowRight,
  Camera,
  Code,
  Gauge,
  Hand,
  Images,
  MousePointer2,
  Pencil,
  PenLine,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'
import { useEffect, useRef } from 'react'
import { routeHref } from '../../app/routes.ts'
import { HandGlyph } from '../../components/HandGlyph.tsx'
import { LogoMark } from '../../components/LogoMark.tsx'
import { type GlyphPose } from '../../gestures/gestureHelp.ts'
import { POSE_GLYPHS } from '../../gestures/poseGlyphs.ts'
import { ToastHost } from '../../ui/ToastHost.tsx'
import { Landmark } from '../../vision/landmarks.ts'
import { HeroArt } from './HeroArt.tsx'
import { DrawPreview, WritePreview } from './ModePreviews.tsx'
import './HomeScreen.css'

const REPOSITORY_URL = 'https://github.com/Kortzyy/DrawAir'
const DRAW_HREF = routeHref('workspace', { mode: 'draw' })
const WRITE_HREF = routeHref('workspace', { mode: 'write' })

const extras = [
  {
    icon: MousePointer2,
    title: 'Press buttons by pointing',
    text: 'Hold two fingers up and rest on a button for a moment to press it.',
  },
  {
    icon: ShieldCheck,
    title: 'Nothing leaves your device',
    text: 'Hand tracking and letter reading both run in your browser. No video, drawing or text is uploaded.',
  },
  {
    icon: Gauge,
    title: 'Live performance numbers',
    text: 'See the tracking rate, detection time and latency, measured as you go.',
  },
]

const gestures: ReadonlyArray<{ pose: GlyphPose; shape: string; text: string; tips: readonly number[] }> = [
  { pose: 'draw', shape: 'Index finger up', text: 'Draws a line, or a line of a letter.', tips: [Landmark.INDEX_TIP] },
  {
    pose: 'select',
    shape: 'Two fingers up',
    text: 'Moves a pointer. Hold still on a button to press it.',
    tips: [Landmark.INDEX_TIP],
  },
  { pose: 'pause', shape: 'Open hand', text: 'Lifts the pen. When writing, a short pause finishes the letter.', tips: [] },
  {
    pose: 'command',
    shape: 'Fist',
    text: 'Hold it to clear the canvas, or to delete the last letter. Settings can make it undo or save instead.',
    tips: [],
  },
]

const steps = [
  { icon: Camera, title: 'Allow the camera', text: 'Your browser asks once. The video stays on this device.' },
  { icon: Hand, title: 'Raise your hand', text: 'Your drawing hand, about an arm’s length from the camera.' },
  {
    icon: Pencil,
    title: 'Draw or write',
    text: 'Point one finger to draw, or switch to Write and form letters in the air.',
  },
]

export function HomeScreen() {
  const headingRef = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    document.title = 'DrawAir · Your Hands. Your Canvas.'
    // Move focus to the page heading when arriving from another screen.
    if (document.activeElement !== document.body) headingRef.current?.focus()
  }, [])

  return (
    <div className="home">
      <header className="home__header">
        <a className="brand" href={routeHref('home')}>
          <LogoMark size={34} />
          <span className="brand__name">DrawAir</span>
        </a>
        <nav className="home__nav" aria-label="DrawAir">
          <a className="btn btn--ghost" href={routeHref('gallery')}>
            <Images size={18} aria-hidden="true" />
            <span>Gallery</span>
          </a>
          <a className="btn btn--ghost" href={REPOSITORY_URL} target="_blank" rel="noreferrer">
            <Code size={18} aria-hidden="true" />
            <span className="home__nav-label">Source code</span>
            <span className="sr-only">(opens GitHub in a new tab)</span>
          </a>
        </nav>
      </header>

      <main className="home__main">
        <section className="hero" aria-labelledby="hero-title">
          <div className="hero__copy">
            <p className="eyebrow">
              <Sparkles size={16} aria-hidden="true" />
              Air drawing and air writing
            </p>
            <h1 id="hero-title" ref={headingRef} tabIndex={-1}>
              <span className="hero__line">Your Hands.</span>{' '}
              <span className="hero__line gradient-text">Your Canvas.</span>{' '}
              <span className="hero__line">No Touch Required.</span>
            </h1>
            <p className="hero__lead">
              DrawAir turns your webcam into a canvas and a keyboard. Point a finger to draw, or write letters in the
              air and watch them become text. Your hands are tracked right in your browser.
            </p>
            <div className="hero__actions">
              <a className="btn btn--primary btn--lg" href={DRAW_HREF}>
                <Pencil size={20} aria-hidden="true" />
                Start drawing
                <ArrowRight size={20} aria-hidden="true" />
              </a>
              <a className="btn btn--ghost btn--lg" href={WRITE_HREF}>
                <PenLine size={20} aria-hidden="true" />
                Try Air Writing
              </a>
            </div>
            <p className="hero__note">Needs a webcam. Works best on a laptop or desktop computer.</p>
          </div>
          <HeroArt />
        </section>

        <section className="modes" aria-labelledby="modes-title">
          <div className="section-head">
            <h2 id="modes-title">Two ways to use your hands</h2>
            <p>Switch between them at any time with the Draw and Write buttons, or the W key.</p>
          </div>
          <div className="bento">
            <article className="bento__card bento__card--wide">
              <DrawPreview />
              <div className="bento__body">
                <h3>
                  <Pencil size={20} aria-hidden="true" />
                  Air Drawing
                </h3>
                <p>
                  Raise one finger and draw. Choose from 8 colors and 3 line sizes, switch to the eraser, and undo or
                  redo, all without touching anything.
                </p>
                <a className="text-link" href={DRAW_HREF}>
                  Open Air Drawing
                  <ArrowRight size={18} aria-hidden="true" />
                </a>
              </div>
            </article>
            <article className="bento__card bento__card--wide">
              <WritePreview />
              <div className="bento__body">
                <h3>
                  <PenLine size={20} aria-hidden="true" />
                  Air Writing
                </h3>
                <p>
                  Write a letter or a digit in the air, then pause: it is typed into the text bar. If it was misread,
                  pick one of the other guesses. Copy your words when you are done.
                </p>
                <a className="text-link" href={WRITE_HREF}>
                  Open Air Writing
                  <ArrowRight size={18} aria-hidden="true" />
                </a>
              </div>
            </article>
            {extras.map(({ icon: Icon, title, text }) => (
              <article key={title} className="bento__card">
                <span className="bento__icon" aria-hidden="true">
                  <Icon size={22} />
                </span>
                <h3>{title}</h3>
                <p>{text}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="gestures" aria-labelledby="gestures-title">
          <div className="section-head">
            <h2 id="gestures-title">Four hand shapes do everything</h2>
            <p>The same shapes work in both modes. The guide in the workspace shows them again whenever you need it.</p>
          </div>
          <ul className="gestures__list">
            {gestures.map((g) => (
              <li key={g.pose} className={`gesture mode--${g.pose}`}>
                <HandGlyph points={POSE_GLYPHS[g.pose]} tips={g.tips} className="gesture__glyph" />
                <h3>{g.shape}</h3>
                <p>{g.text}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="steps" aria-labelledby="steps-title">
          <h2 id="steps-title">How to try it</h2>
          <ol className="steps__list">
            {steps.map(({ icon: Icon, title, text }, i) => (
              <li key={title} className="step">
                <span className="step__icon" aria-hidden="true">
                  <Icon size={22} />
                </span>
                <div>
                  <h3>
                    <span className="step__number">{i + 1}.</span> {title}
                  </h3>
                  <p>{text}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section className="info-grid" aria-label="About DrawAir">
          <article className="info-card">
            <ShieldCheck size={24} aria-hidden="true" className="info-card__icon info-card__icon--good" />
            <h2>Private by design</h2>
            <p>
              Hand tracking runs on your device with Google’s open-source MediaPipe, and so does DrawAir’s own letter
              reader. DrawAir has no accounts and sends nothing anywhere: no video, no drawings, no text, no
              analytics. Your drawings, text and settings are kept in this browser only. The site’s security policy
              also blocks the usage statistics MediaPipe would otherwise send to Google.
            </p>
          </article>
          <article className="info-card">
            <Images size={24} aria-hidden="true" className="info-card__icon" />
            <h2>Your gallery, even offline</h2>
            <p>
              Save drawings to a gallery kept in this browser, and download them as PNG pictures with a transparent,
              dark or white background, or your text as a file. Drawing and writing work offline too, once you have
              used each with a connection, and your browser can install DrawAir like an app.
            </p>
            <a className="text-link" href={routeHref('gallery')}>
              Open your gallery
              <ArrowRight size={18} aria-hidden="true" />
            </a>
          </article>
        </section>

        <section className="cta" aria-labelledby="cta-title">
          <h2 id="cta-title">Ready? Raise your hand.</h2>
          <div className="hero__actions">
            <a className="btn btn--primary btn--lg" href={DRAW_HREF}>
              <Pencil size={20} aria-hidden="true" />
              Start drawing
            </a>
            <a className="btn btn--ghost btn--lg" href={WRITE_HREF}>
              <PenLine size={20} aria-hidden="true" />
              Try Air Writing
            </a>
          </div>
        </section>
      </main>

      <footer className="home__footer">
        <p>
          DrawAir is open source under the MIT License. Made by{' '}
          <a href="https://github.com/Kortzyy" target="_blank" rel="noreferrer">
            Kortzyy<span className="sr-only"> (opens GitHub in a new tab)</span>
          </a>
          .
        </p>
      </footer>

      <ToastHost placement="bottom" />
    </div>
  )
}
