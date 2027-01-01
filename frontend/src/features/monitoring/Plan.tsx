import { useT } from '../../config/language'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { usePrefs } from '../../store/preferences'
import { useWorkspace } from '../../hooks/workspace'
import { isOpen } from '../../types/domain'
import { download } from './Player'
import { parseLayout, diagramId, type Placement } from './layout'
export default function Plan() {
  const site = usePrefs((p) => p.site)
  return <Diagram key={site} />
}
function Diagram() {
  const t = useT()

  const { data, session } = useWorkspace()
  const [url, show] = useState(''),
    [zoom, scale] = useState(1),
    [angle, rotate] = useState(0)
  const [positions, place] = useState<Record<string, Placement>>({})
  const [camera, pick] = useState(data.cameras[0]?.id || '')
  const [ratio, resize] = useState(1.6)
  const [diagram, identify] = useState(session.demo ? 'exercise-v1' : '')
  const reading = useRef(0)
  const panel = useRef<HTMLDivElement>(null)
  useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url)
    },
    [url],
  )
  useEffect(
    () => () => {
      reading.current++
    },
    [],
  )
  const selected = data.cameras.find((c) => c.id === camera)
  function locate(x: number, y: number) {
    if (selected)
      place({
        ...positions,
        [camera]: { x: Math.max(0, Math.min(1, x)), y: Math.max(0, Math.min(1, y)), angle },
      })
  }
  return (
    <div className="stack">
      <h1>{t('Floor plan')}</h1>
      <p>
        {t(
          'Approximate coverage only. Place cameras on the diagram. Camera zones are shown separately.',
        )}{' '}
        {t('The diagram stays on this device. Save positions only to approved storage.')}
      </p>
      <div className="row controls">
        <label className="field">
          {t('Authorized PNG or JPEG')}
          <input
            type="file"
            accept="image/jpeg,image/png"
            onChange={async (e) => {
              const file = e.target.files?.[0]
              e.target.value = ''
              if (!file) return
              const ticket = ++reading.current
              try {
                if (!['image/jpeg', 'image/png'].includes(file.type) || file.size > 4000000)
                  throw Error()
                const img = await createImageBitmap(file)
                const { width, height } = img
                img.close()
                if (width * height > 16000000 || width / height > 5 || height / width > 5) throw Error()
                const id = await diagramId(file)
                if (ticket !== reading.current) return
                identify(id)
                rotate(0)
                resize(width / height)
                show(URL.createObjectURL(file))
                place({})
                scale(1)
              } catch {
                toast.error(t('Use a valid PNG or JPEG up to 4 MB and 16 megapixels.'))
              }
            }}
          />
        </label>
        <label className="field">
          {t('Camera')}
          <select
            value={camera}
            onChange={(e) => {
              pick(e.target.value)
              rotate(positions[e.target.value]?.angle ?? 0)
            }}
          >
            {data.cameras.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          {t('Orientation')} · {angle}°
          <input
            type="range"
            min="0"
            max="359"
            value={angle}
            onChange={(e) => {
              const a = Number(e.target.value)
              rotate(a)
              if (positions[camera])
                place({ ...positions, [camera]: { ...positions[camera], angle: a } })
            }}
          />
        </label>
        <label className="field">
          {t('Zoom')} · {zoom}×
          <input
            type="range"
            min="1"
            max="4"
            step=".25"
            value={zoom}
            onChange={(e) => scale(Number(e.target.value))}
          />
        </label>
        <button
          className="btn"
          onClick={() =>
            panel.current?.requestFullscreen
              ? panel.current.requestFullscreen().catch(() => toast.error(t('Fullscreen unavailable')))
              : toast.error(t('Fullscreen unavailable'))
          }
        >
          {t('Fullscreen')}
        </button>
      </div>
      {diagram && (
        <div className="row controls">
          <button
            className="btn"
            disabled={!positions[camera]}
            onClick={() => {
              const next = { ...positions }
              delete next[camera]
              place(next)
              rotate(0)
            }}
          >
            {t('Remove marker')}
          </button>
          <button
            className="btn"
            disabled={!Object.keys(positions).length}
            onClick={() => {
              const blob = new Blob([JSON.stringify({ version: 1, diagram, positions })], {
                type: 'application/json',
              })
              download(blob, 'matkavach-layout.json')
            }}
          >
            {t('Save positions')}
          </button>
          <label className="field">
            {t('Load positions')}
            <input
              type="file"
              accept=".json,application/json"
              onChange={async (e) => {
                const file = e.target.files?.[0]
                e.target.value = ''
                if (!file) return
                const ticket = ++reading.current
                try {
                  if (file.size > 1024 * 1024) throw Error()
                  const next = parseLayout(
                    await file.text(),
                    diagram,
                    data.cameras.map((c) => c.id),
                  )
                  if (ticket !== reading.current) return
                  place(next)
                  const first = Object.keys(next)[0]
                  pick(first)
                  rotate(next[first].angle)
                  toast.success(t('Positions loaded'))
                } catch {
                  toast.error(t('Choose a valid layout for this diagram and camera list.'))
                }
              }}
            />
          </label>
        </div>
      )}
      <div ref={panel} className="plan-scroll panel">
        {url || session.demo ? (
          <div className="plan" style={{ aspectRatio: ratio, width: zoom * 100 + '%' }}>
            <button
              className="plan-sheet"
              onClick={(e) => {
                const r = e.currentTarget.getBoundingClientRect()
                if (e.detail) locate((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height)
                else locate(0.5, 0.5)
              }}
              onKeyDown={(e) => {
                if (!e.key.startsWith('Arrow')) return
                e.preventDefault()
                const { x, y } = positions[camera] || { x: 0.5, y: 0.5 }
                locate(
                  Math.max(
                    0,
                    Math.min(
                      1,
                      x + (e.key === 'ArrowLeft' ? -0.01 : e.key === 'ArrowRight' ? 0.01 : 0),
                    ),
                  ),
                  Math.max(
                    0,
                    Math.min(1, y + (e.key === 'ArrowUp' ? -0.01 : e.key === 'ArrowDown' ? 0.01 : 0)),
                  ),
                )
              }}
            >
              <span className="sr-only">{t('Place camera here. Use arrows to adjust.')}</span>
              {url ? (
                <img src={url} alt={t('Local site diagram')} />
              ) : (
                <span className="fictional">
                  <span>{t('Strongroom A')}</span>
                  <span>{t('Hallway')}</span>
                  <span>{t('Strongroom B')}</span>
                  <span>{t('Fictional site · Exercise only')}</span>
                </span>
              )}
            </button>
            {data.cameras.map((c) => {
              const point = positions[c.id]
              if (!point) return null
              const incident = data.incidents.find((i) => i.camera === c.id && isOpen(i))
              return (
                <div
                  key={c.id}
                  className="pin"
                  style={{ left: point.x * 100 + '%', top: point.y * 100 + '%' }}
                >
                  <i style={{ transform: 'rotate(' + point.angle + 'deg)' }} />
                  <Link to={'/dashboard/live?camera=' + c.id}>
                    {c.name} · {t(c.state)}
                  </Link>
                  {incident && (
                    <Link className="link" to={'/dashboard/incidents?id=' + incident.id}>
                      {t(incident.severity)} · {t('Review')}
                    </Link>
                  )}
                </div>
              )
            })}
          </div>
        ) : (
          <p>{t('Choose an approved site diagram to begin.')}</p>
        )}
      </div>
      {selected && (
        <section className="panel">
          <h2>
            {selected.area} · {selected.name}
          </h2>
          {data.zones
            .filter((z) => z.camera === selected.id)
            .map((z) => (
              <Link className="list-item" key={z.id} to={'/dashboard/zones?id=' + z.id}>
                <svg width="64" height="42" viewBox="0 0 100 100">
                  <polyline
                    points={z.points
                      .concat(z.kind === 'Line' ? [] : [z.points[0]])
                      .map(([x, y]) => x * 100 + ',' + y * 100)
                      .join(' ')}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={4}
                  />
                </svg>
                {z.name} · {t(z.enabled ? 'Enabled' : 'Disabled')}
              </Link>
            ))}
        </section>
      )}
    </div>
  )
}
