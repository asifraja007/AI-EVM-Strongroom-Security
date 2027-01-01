import { useT, Language } from '../../config/language'
import { lazy, Suspense, useEffect, useRef, useCallback, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { startDemo } from '../../services/adapters/session'
import { demoAllowed } from '../../services/api/http'
import { Link } from 'react-router-dom'
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Menu,
  Play,
  X,
} from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { brand } from '../../config/brand'
import Brand from '../../components/common/Brand'
import { Details, Closing } from './sections/Details'
import { Explainer, Detection, Fallback } from './sections/Interactive'
import './landing.css'

gsap.registerPlugin(ScrollTrigger)
const compactQuery = '(max-width:820px),(max-aspect-ratio:11/10)'
const World = lazy(() => import('./scenes/World'))
const links = ['Overview', 'Technology', 'Architecture', 'Features', 'Dashboard']
const shots = ['overview', 'edge', 'vision', 'breach', 'technology', 'dashboard', 'explore']
const copy = [
  [
    '02 / Secure storage',
    'Intelligence Starts at the Edge.',
    'Our mission is to protect ballots and EVMs from the moment they enter storage until counting begins.',
  ],
  [
    '03 / Perimeter intelligence',
    'Every Movement in Context.',
    'A track follows the person through the frame. Detection alone cannot determine whether someone is authorized.',
  ],
  [
    '04 / Incident detection',
    'Detect. Verify. Respond.',
    'A crossing triggers an incident with the camera, zone and time attached. An officer reviews the evidence and decides how to respond.',
  ],
]
export function DemoLink({ closing = false }: { closing?: boolean } = {}) {
  const t = useT()

  const client = useQueryClient()
  if (!demoAllowed)
    return (
      <Link className="btn demo-link" to="/login">
        {t('Sign In')}
      </Link>
    )
  return (
    <Link
      className="btn demo-link"
      to="/dashboard"
      onClick={() => {
        client.clear()
        client.setQueryData(['session'], startDemo('Administrator'))
      }}
    >
      <Play size={17} fill="currentColor" />
      {closing ? t('Experience ' + brand.name) : t('Launch Demo')}
    </Link>
  )
}
export default function Landing() {
  const t = useT()

  const reduced = useReducedMotion()
  const [menu, setMenu] = useState(false),
    [active, setActive] = useState('Overview'),
    [solid, setSolid] = useState(false)
  const [progress, setProgress] = useState(0),
    [step, setStep] = useState(0)
  const [selected, pick] = useState(-1),
    [expanded, expand] = useState<boolean | null>(null),
    [hover, highlight] = useState(-1)
  type Quality = 'High' | 'Medium' | 'Low'
  const [chosen, setQuality] = useState<Quality | null>(null)
  const [compact, setCompact] = useState(() => window.matchMedia(compactQuery).matches)
  useEffect(() => {
    const media = window.matchMedia(compactQuery)
    const resize = () => setCompact(media.matches)
    media.addEventListener('change', resize)
    return () => media.removeEventListener('change', resize)
  }, [])
  const quality: Quality =
    chosen ?? (compact || reduced ? 'Low' : navigator.hardwareConcurrency >= 12 ? 'High' : 'Medium')
  const [failed, fail] = useState(() => {
    if (quality === 'Low') return false
    const gl = document.createElement('canvas').getContext('webgl2')
    gl?.getExtension('WEBGL_lose_context')?.loseContext()
    return !gl
  })
  const onFail = useCallback(() => fail(true), [])
  const track = useRef<HTMLDivElement>(null)
  const scene = Math.round(progress)
  const auto = Math.min(1, Math.max(0, (progress - 3.5) * 2))
  const [amount, setAmount] = useState(1)
  const spread = expanded === null ? auto : amount
  const latest = useRef(spread)
  useEffect(() => {
    latest.current = spread
  }, [spread])
  useEffect(() => {
    if (expanded === null) return
    const position = { value: latest.current }
    const tween = gsap.to(position, {
      value: Number(expanded),
      duration: reduced ? 0 : 0.55,
      ease: 'power2.inOut',
      onUpdate: () => setAmount(position.value),
    })
    return () => {
      tween.kill()
    }
  }, [expanded, reduced])
  function focus(i: number) {
    pick(i)
    setAmount(spread)
    expand(true)
  }
  function reset() {
    pick(-1)
    expand(null)
  }
  useEffect(() => {
    const trigger = ScrollTrigger.create({
      trigger: track.current,
      start: 'top top',
      end: 'bottom bottom',
      onUpdate: update,
      onRefresh: update,
    })
    function update() {
      if (!track.current) return
      const { top, height } = track.current.getBoundingClientRect()
      setProgress(Math.max(0, Math.min(4, Math.round((-top * 5000) / height) / 1000)))
      const past = (id: string) =>
        document.getElementById(id)!.getBoundingClientRect().top < innerHeight * 0.44
      setSolid(scrollY > 30)
      setActive(links.findLast((l) => past(l.toLowerCase())) || 'Overview')
      setStep(shots.findLastIndex(past))
    }
    function escape(e: KeyboardEvent) {
      if (e.key === 'Escape') setMenu(false)
    }
    update()
    window.addEventListener('resize', update)
    window.addEventListener('scroll', update)
    window.addEventListener('keydown', escape)
    return () => {
      trigger.kill()
      window.removeEventListener('resize', update)
      window.removeEventListener('scroll', update)
      window.removeEventListener('keydown', escape)
    }
  }, [])
  function go(id: string) {
    setMenu(false)
    document.getElementById(id)?.scrollIntoView({ behavior: reduced ? 'instant' : 'smooth' })
  }
  const simple = quality === 'Low' || failed
  return (
    <div className="landing">
      <header className={'public-nav ' + (solid || menu ? 'solid' : '')}>
        <Brand />
        <nav aria-label={t('Main')} className={menu ? 'open' : ''}>
          {links.map((name) => (
            <a
              key={name}
              href={'#' + name.toLowerCase()}
              aria-current={active === name ? 'location' : undefined}
              onClick={(e) => {
                e.preventDefault()
                go(name.toLowerCase())
              }}
            >
              {t(name)}
            </a>
          ))}
        </nav>
        <div className="row">
          <Language />
          <Link className="btn sign-in" to="/login">
            {t('Sign In')} <ArrowUpRight size={17} />
          </Link>
          <button
            className="mobile-menu"
            aria-label={t('Toggle menu')}
            aria-expanded={menu}
            onClick={() => setMenu(!menu)}
          >
            {menu ? <X /> : <Menu />}
          </button>
        </div>
      </header>
      <main id="main">
        <div className="journey" ref={track}>
          {shots.slice(0, 5).map((id, i) => (
            <div key={id} id={id} className="anchor" style={{ top: i * 20 + '%' }} />
          ))}
          <div className={'stage shot' + scene}>
            <div className="backdrop" style={{ opacity: 1 - Math.min(1, progress * 2) }}>
              <div className="vault-poster" />
              <svg viewBox="0 0 1672 941" preserveAspectRatio="none" aria-hidden="true">
                <path
                  d="M787 724 437 778 1633 802 1481 733"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="3"
                />
              </svg>
            </div>
            {!simple ? (
              <Suspense fallback={null}>
                <World
                  progress={progress}
                  quality={quality}
                  selected={selected}
                  spread={spread}
                  hover={hover}
                  onPick={focus}
                  onHover={highlight}
                  onFail={onFail}
                />
              </Suspense>
            ) : (
              <Fallback scene={scene} spread={spread} selected={selected} focus={focus} />
            )}
            {scene === 0 && (
              <>
                <div
                  className="room-info"
                  style={{ opacity: Math.max(0, 1 - progress * 4) }}
                  aria-hidden="true"
                >
                  <div className="cam-marker">
                    <span>{t('Camera 01')}</span>
                    <b />
                  </div>
                  <div className="zone-marker">
                    <div />
                    <span>{t('Restricted zone')}</span>
                  </div>
                </div>
                <div
                  className="hero-copy"
                  style={{
                    opacity: reduced ? 1 : 1 - Math.min(1, progress * 2),
                    transform: reduced ? undefined : 'translateY(' + progress * -65 + 'px)',
                  }}
                >
                  <div className="eyebrow">{t('AI-Powered Election Security')}</div>
                  <h1 aria-label={t('Guarding the Vote. Protecting Democracy.')}>
                    {['Guarding the', 'Vote.', 'Protecting', 'Democracy.'].map((s, i) => (
                      <span key={s}>
                        <motion.span
                          initial={reduced ? false : { y: '60%', opacity: 0 }}
                          animate={{ y: 0, opacity: 1 }}
                          transition={{ duration: 0.72, delay: i * 0.09, ease: [0.18, 0.8, 0.25, 1] }}
                        >
                          {t(s)}
                        </motion.span>
                      </span>
                    ))}
                  </h1>
                  <p>{t(brand.description)}</p>
                  <div className="row hero-buttons">
                    <button
                      className="btn primary"
                      onPointerMove={(e) => {
                        if (e.pointerType === 'mouse' && !reduced) {
                          const r = e.currentTarget.getBoundingClientRect()
                          e.currentTarget.style.transform =
                            'translate(' +
                            (e.clientX - r.x - r.width / 2) * 0.055 +
                            'px,' +
                            (e.clientY - r.y - r.height / 2) * 0.1 +
                            'px)'
                        }
                      }}
                      onPointerLeave={(e) => (e.currentTarget.style.transform = '')}
                      onClick={() => go('edge')}
                    >
                      {t('Explore Technology')} <ArrowRight size={19} />
                    </button>
                    <DemoLink />
                  </div>
                </div>
              </>
            )}
            {scene >= 1 && scene <= 3 && (
              <div className="chapter" key={scene}>
                <div className="eyebrow">{t(copy[scene - 1][0])}</div>
                <h2>{t(copy[scene - 1][1])}</h2>
                {scene === 1 ? (
                  <>
                    <section aria-label={t('Project mission')}>
                      <p>{t(copy[0][2])}</p>
                    </section>
                    <section aria-label={t('Strongroom security challenges')}>
                      <p>
                        {t(
                          'Officers watching several entrances can miss a brief crossing. ' +
                            brand.name +
                            ' flags the moment and links it to the camera view for review.',
                        )}
                      </p>
                    </section>
                    <div className="chapter-tag micro">{t('Camera 01 · Edge AI processing')}</div>
                  </>
                ) : (
                  <p>{t(copy[scene - 1][2])}</p>
                )}
                {scene === 2 && (
                  <button className="btn" onClick={() => go('breach')}>
                    {t('Simulate crossing')} <ArrowRight size={16} />
                  </button>
                )}
              </div>
            )}
            {(scene === 2 || scene === 3) && <Detection progress={progress} />}
            {scene === 4 && (
              <Explainer
                {...{ selected, focus, reset, highlight, spread }}
                toggle={() => {
                  setAmount(spread)
                  expand(!(expanded ?? spread > 0.5))
                  pick(-1)
                }}
              />
            )}
            <div className="stage-controls">
              <button
                className="scroll-cue"
                onClick={() => go(scene === 4 ? 'architecture' : shots[scene + 1])}
              >
                <ArrowDown size={16} />
                <span>{t(scene === 4 ? 'Architecture' : 'Scroll to explore')}</span>
              </button>
              <div className="project-plate" aria-label={t('Project') + ' ' + brand.projectId}>
                <i />
                {brand.projectId}
              </div>
              <div className="scene-steps">
                <span>0{Math.max(1, step + 1)}</span>
                <div>
                  <i style={{ width: ((step + 1) / 7) * 100 + '%' }} />
                </div>
                07
                <button
                  disabled={scene === 0}
                  onClick={() => go(shots[scene - 1])}
                  aria-label={t('Previous scene')}
                >
                  <ChevronLeft size={17} />
                </button>
                <button
                  onClick={() => go(scene === 4 ? 'architecture' : shots[scene + 1])}
                  aria-label={t('Next scene')}
                >
                  <ChevronRight size={17} />
                </button>
              </div>
            </div>
          </div>
        </div>
        <Details />
        <Closing />
      </main>
      <footer>
        <Brand />
        <span className="hindi" lang="hi">
          {brand.hindiName}
        </span>
        <p>
          {brand.projectId} · {t(brand.title)}
        </p>
        <a
          href="#faq"
          className="link"
          onClick={(event) => {
            event.preventDefault()
            go('faq')
          }}
        >
          {t('FAQ')}
        </a>
        {failed ? (
          <Link className="link" to="/webgl-unavailable">
            {t('WebGL unavailable')}
          </Link>
        ) : (
          <label>
            {t('Scene quality')}{' '}
            <select value={quality} onChange={(e) => setQuality(e.target.value as Quality)}>
              {['High', 'Medium', 'Low'].map((x) => (
                <option key={x} value={x}>
                  {t(x)}
                </option>
              ))}
            </select>
          </label>
        )}
      </footer>
    </div>
  )
}
