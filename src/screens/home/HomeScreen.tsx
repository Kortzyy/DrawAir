import { ArrowRight, Camera, Code, Hand, Pencil, ShieldCheck, Sparkles } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { routeHref } from '../../app/routes.ts'
import { LogoMark } from '../../components/LogoMark.tsx'
import { HeroArt } from './HeroArt.tsx'
import './HomeScreen.css'

const REPOSITORY_URL = 'https://github.com/Kortzyy/DrawAir'

const steps = [
  { icon: Camera, title: 'Allow the camera', text: 'Your browser asks once. The video stays on this device.' },
  { icon: Hand, title: 'Raise your hand', text: 'Your drawing hand, about an arm’s length from the camera.' },
  {
    icon: Pencil,
    title: 'Point and draw',
    text: 'One finger draws. Two fingers press buttons. Hold a fist to clear.',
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
        <a className="btn btn--ghost" href={REPOSITORY_URL} target="_blank" rel="noreferrer">
          <Code size={18} aria-hidden="true" />
          <span>Source code</span>
          <span className="sr-only">(opens GitHub in a new tab)</span>
        </a>
      </header>

      <main className="home__main">
        <section className="hero" aria-labelledby="hero-title">
          <div className="hero__copy">
            <p className="eyebrow">
              <Sparkles size={16} aria-hidden="true" />
              Early preview: air drawing
            </p>
            <h1 id="hero-title" ref={headingRef} tabIndex={-1}>
              <span className="hero__line">Your Hands.</span>{' '}
              <span className="hero__line gradient-text">Your Canvas.</span>{' '}
              <span className="hero__line">No Touch Required.</span>
            </h1>
            <p className="hero__lead">
              DrawAir turns your webcam into a drawing tool. Point a finger and draw in the air, while 21 points on
              each hand are tracked right in your browser.
            </p>
            <div className="hero__actions">
              <a className="btn btn--primary btn--lg" href={routeHref('workspace')}>
                <Pencil size={20} aria-hidden="true" />
                Start drawing
                <ArrowRight size={20} aria-hidden="true" />
              </a>
            </div>
            <p className="hero__note">Needs a webcam. Works best on a laptop or desktop computer.</p>
          </div>
          <HeroArt />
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
              Hand tracking runs on your device with Google’s open-source MediaPipe. DrawAir has no accounts and sends
              nothing anywhere: no video, no drawings, no analytics. The site’s security policy also blocks the usage
              statistics MediaPipe would otherwise send to Google.
            </p>
          </article>
          <article className="info-card">
            <Sparkles size={24} aria-hidden="true" className="info-card__icon" />
            <h2>Coming next</h2>
            <p>
              Writing letters and numbers in the air and turning them into typed text, then saving and exporting your
              drawings.
            </p>
          </article>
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
    </div>
  )
}
