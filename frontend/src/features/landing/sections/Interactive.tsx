import { useT } from '../../../config/language'
import { RotateCcw, Boxes } from 'lucide-react'
import './interactive.css'
const parts = [
  ['Protective housing', 'Shields the optical assembly from dust and impact.'],
  ['Optical lens', 'Focuses incoming light onto the sensor.'],
  ['Image sensor', 'Converts light into a digital frame.'],
  ['Processing board', 'Prepares each frame for encoding and analysis.'],
  ['Edge AI module', 'Runs a detection model near the camera.'],
  ['Network interface', 'Transports the stream and event metadata.'],
  ['Mounting assembly', 'Holds the camera at the chosen angle.'],
]
type Props = { selected: number; focus: (n: number) => void; spread: number }
export function Explainer({
  selected,
  focus,
  reset,
  highlight,
  spread,
  toggle,
}: Props & { reset: () => void; highlight: (n: number) => void; toggle: () => void }) {
  const t = useT()

  return (
    <div className="explainer">
      <div className="eyebrow">{t('05 / Conceptual model')}</div>
      <h2>{t('Engineered for Vigilance.')}</h2>
      <div className="parts">
        {parts.map(([name], i) => (
          <button
            key={name}
            aria-pressed={selected === i}
            onMouseEnter={() => highlight(i)}
            onMouseLeave={() => highlight(-1)}
            onClick={() => focus(i)}
          >
            <span>0{i + 1}</span>
            {t(name)}
          </button>
        ))}
      </div>
      <p aria-live="polite">
        {t(selected === -1 ? 'Select a component to inspect its role.' : parts[selected][1])}
      </p>
      <div className="row">
        <button className="btn" onClick={toggle}>
          <Boxes size={16} />
          {t(spread > 0.5 ? 'Assemble' : 'Disassemble')}
        </button>
        <button className="btn" onClick={reset}>
          <RotateCcw size={15} />
          {t('Reset view')}
        </button>
      </div>
    </div>
  )
}
export function Fallback({ scene, spread, selected, focus }: Props & { scene: number }) {
  const t = useT()
  if (scene !== 4 && scene !== 1) return null
  return (
    <div className={'diagram ' + (scene === 4 && spread > 0.5 ? 'open' : '')}>
      {[1, 2, 3, 0, 4, 5, 6].map((i) => (
        <button
          disabled={scene === 1}
          aria-label={t('Focus') + ' ' + t(parts[i][0]) + ' · 0' + (i + 1)}
          aria-pressed={selected === i}
          key={i}
          className={'piece p' + i + (selected === i ? ' active' : '')}
          onClick={() => focus(i)}
        >
          {scene === 4 && spread > 0.5 && <span>0{i + 1}</span>}
        </button>
      ))}
    </div>
  )
}
export function Detection({ progress }: { progress: number }) {
  const t = useT()
  const breached = progress >= 2.5
  const x = 12 + Math.max(0, Math.min(1, (progress - 1.6) / 1.8)) * 60
  return (
    <figure className={'detection ' + (breached ? 'crossed' : '')}>
      <img
        style={{ filter: 'blur(' + Math.max(0, 1 - Math.abs(progress - 1.5) * 3) * 4 + 'px)' }}
        src="/images/cam0.webp"
        alt={t('Simulated person approaching the marked vault perimeter')}
      />
      <svg viewBox="0 0 800 450" aria-hidden="true">
        <polygon
          points="336,187 625,187 730,407 336,407"
          fill="currentColor"
          fillOpacity=".14"
          stroke="currentColor"
          strokeWidth="2"
        />
        <g transform={'translate(' + x * 8 + ' 148)'}>
          <ellipse cx="0" cy="202" rx="48" ry="7" opacity=".44" />
          <circle r="19" cy="24" fill="#171613" />
          <path
            d="M-8 41 Q-36 43 -31 82L-42 130L-31 134L-16 87L-23 191L-31 205L-8 205L1 127L19 202L41 202L35 193L19 102L28 118L42 117L27 57L10 40Z"
            fill="#171613"
          />
          <rect x="-55" width="110" height="212" fill="none" stroke="currentColor" strokeWidth="2" />
          <text x="-54" y="-9" fontSize="17" fill="white">
            ID 04 · 96%
          </text>
        </g>
      </svg>
      <figcaption>
        {t('CAMERA 01 · SIMULATION')} <span>21:04:0{Math.floor(progress * 2)}</span>
      </figcaption>
      <strong>{t(breached ? 'Crossing · Incident created' : 'Person tracked')}</strong>
    </figure>
  )
}
