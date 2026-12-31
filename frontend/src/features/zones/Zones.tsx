import { useCallback, useEffect, useState, useRef } from 'react'
import { useBlocker, useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { useWorkspace } from '../../hooks/workspace'
import { severities, type Point, type Zone } from '../../types/domain'
import { Empty, Select } from '../../components/ui/Controls'
import { normalized, valid } from './polygon'
import { frame } from '../monitoring/Player'
function blank(camera: string): Zone {
  return { id: '', camera, name: '', points: [], severity: 'High', enabled: true }
}
export default function Zones() {
  const { data, operator, session, save, busy } = useWorkspace()
  const [params] = useSearchParams()
  const [base, setBase] = useState(
      () =>
        data.zones.find((zone) => zone.id === params.get('id')) ??
        data.zones[0] ??
        blank(data.cameras[0]?.id),
    ),
    [draft, set] = useState(base)
  const [history, record] = useState<Point[][]>([]),
    [future, redo] = useState<Point[][]>([]),
    [preview, toggle] = useState(false)
  const drag = useRef<{ index: number; points: Point[] } | null>(null)
  const dirty = JSON.stringify(base) !== JSON.stringify(draft)
  const blocker = useBlocker(dirty)
  useEffect(() => {
    if (blocker.state === 'blocked') {
      if (confirm('Discard unsaved zone edits?')) blocker.proceed()
      else blocker.reset()
    }
  }, [blocker])
  useEffect(() => {
    if (!dirty) return
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = true
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])
  const c = data.cameras.find((c) => c.id === draft.camera)
  const editing = operator && !preview,
    points = draft.points
  const resetDraft = useCallback((zone: Zone) => {
    setBase(zone)
    set(zone)
    record([])
    redo([])
    toggle(false)
  }, [])
  useEffect(() => {
    // Only move to another site's first camera when no edits need preserving.
    if (!c && !dirty && data.cameras.length) {
      resetDraft(data.zones[0] ?? blank(data.cameras[0].id))
    }
  }, [c, dirty, data.cameras, data.zones, resetDraft])
  function load(z: Zone) {
    if (!dirty || confirm('Discard unsaved zone edits?')) resetDraft(z)
  }
  function change(next: Point[]) {
    record([...history, points])
    redo([])
    set({ ...draft, points: next })
  }
  function move(i: number, p: Point) {
    return points.map((old, j) => (i === j ? p : old))
  }
  async function commit() {
    if (!valid(points) || !draft.name.trim())
      return toast.error(
        'Name the zone and draw a non-intersecting polygon with at least three points.',
      )
    const value = { ...draft, id: draft.id || 'Z-' + Date.now(), name: draft.name.trim() }
    if (await save({ op: 'zone', create: !draft.id, value }, 'Zone saved')) resetDraft(value)
  }
  function position(e: React.PointerEvent<SVGSVGElement>) {
    const r = e.currentTarget.getBoundingClientRect()
    return normalized((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height)
  }
  if (!data.cameras.length) return <Empty>No cameras configured.</Empty>
  return (
    <div className="stack">
      <h1>Perimeter Zones</h1>
      <div className="row">
        <select
          aria-label="Camera"
          value={c?.id || ''}
          onChange={(e) =>
            load(data.zones.find((z) => z.camera === e.target.value) || blank(e.target.value))
          }
        >
          {!c && <option value="">Choose a camera</option>}
          {data.cameras.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        {data.zones
          .filter((z) => z.camera === c?.id)
          .map((z) => (
            <button
              key={z.id}
              className={'btn ' + (z.id === draft.id ? 'primary' : '')}
              onClick={() => load(z)}
            >
              {z.name}
            </button>
          ))}
        {operator && c && (
          <button className="btn" onClick={() => load(blank(c.id))}>
            New zone
          </button>
        )}
      </div>
      {c ? (
        <div className="split">
          <section className="panel stack content-start">
            <div className="row between">
              <h2>{preview ? 'Preview' : 'Restricted boundary'}</h2>
              {dirty && <span className="micro">Unsaved</span>}
            </div>
            <div className="boundary">
              {session.demo ? (
                <img src={frame(c)} alt={c.name} />
              ) : c.stream ? (
                <video src={c.stream} muted playsInline autoPlay />
              ) : (
                <Empty>Stream unavailable</Empty>
              )}
              <svg
                viewBox="0 0 800 450"
                aria-label="Zone drawing area"
                onPointerDown={(e) => {
                  if (editing && e.target === e.currentTarget) change([...points, position(e)])
                }}
                onPointerMove={(e) => {
                  if (drag.current) set({ ...draft, points: move(drag.current.index, position(e)) })
                }}
                onLostPointerCapture={() => {
                  if (drag.current) {
                    record([...history, drag.current.points])
                    redo([])
                    drag.current = null
                  }
                }}
              >
                <polygon
                  pointerEvents="none"
                  points={points.map(([x, y]) => x * 800 + ',' + y * 450).join(' ')}
                />
                {editing &&
                  points.map(([x, y], i) => (
                    <circle
                      key={i}
                      cx={x * 800}
                      cy={y * 450}
                      r={10}
                      tabIndex={0}
                      role="button"
                      aria-label={'Vertex ' + (i + 1)}
                      onPointerDown={(e) => {
                        drag.current = { index: i, points }
                        e.currentTarget.setPointerCapture(e.pointerId)
                      }}
                      onKeyDown={(e) => {
                        const k = e.key
                        if (k.startsWith('Arrow')) {
                          e.preventDefault()
                          change(
                            move(
                              i,
                              normalized(
                                x + (k === 'ArrowRight' ? 0.01 : k === 'ArrowLeft' ? -0.01 : 0),
                                y + (k === 'ArrowDown' ? 0.01 : k === 'ArrowUp' ? -0.01 : 0),
                              ),
                            ),
                          )
                        }
                        if (k === 'Delete') change(points.filter((_, j) => i !== j))
                      }}
                    />
                  ))}
              </svg>
            </div>
            <p className="muted">
              {points.length} points ·{' '}
              {editing
                ? 'Click to add points. Drag or use arrow keys to adjust. Delete removes a focused point.'
                : 'Preview only'}
            </p>
            {editing && (
              <div className="row">
                <button
                  className="btn"
                  onClick={() =>
                    change([
                      ...points,
                      [
                        [0.2, 0.2],
                        [0.8, 0.2],
                        [0.8, 0.8],
                        [0.2, 0.8],
                      ][points.length % 4] as Point,
                    ])
                  }
                >
                  Add point
                </button>
                <button
                  className="btn"
                  disabled={!history.length}
                  onClick={() => {
                    set({ ...draft, points: history.at(-1)! })
                    record(history.slice(0, -1))
                    redo([points, ...future])
                  }}
                >
                  Undo
                </button>
                <button
                  className="btn"
                  disabled={!future.length}
                  onClick={() => {
                    record([...history, points])
                    set({ ...draft, points: future[0] })
                    redo(future.slice(1))
                  }}
                >
                  Redo
                </button>
                <button className="btn" onClick={() => change([])}>
                  Clear
                </button>
              </div>
            )}
          </section>
          <div className="panel stack content-start">
            <fieldset disabled={!editing || busy} className="stack">
              <label className="field">
                Zone name
                <input
                  value={draft.name}
                  maxLength={70}
                  onChange={(e) => set({ ...draft, name: e.target.value })}
                />
              </label>
              <label className="field">
                Severity
                <Select
                  label="Severity"
                  value={draft.severity}
                  set={(s) => set({ ...draft, severity: s as Zone['severity'] })}
                  items={severities}
                />
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={draft.enabled}
                  onChange={() => set({ ...draft, enabled: !draft.enabled })}
                />
                Enabled
              </label>
            </fieldset>
            {operator && (
              <>
                <button className="btn" onClick={() => toggle(!preview)}>
                  {preview ? 'Edit boundary' : 'Preview'}
                </button>
                <button
                  className="btn primary"
                  disabled={busy || !dirty || (!session.demo && !c.stream)}
                  onClick={commit}
                >
                  Save configuration
                </button>
                {draft.id && (
                  <button
                    className="btn destructive"
                    disabled={busy}
                    onClick={async () => {
                      if (
                        confirm('Delete this zone?') &&
                        (await save({ op: 'delete', value: draft.id }, 'Zone deleted'))
                      )
                        resetDraft(blank(c.id))
                    }}
                  >
                    Delete zone
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      ) : (
        <Empty>Select a camera at this site or return to the previous site to resume editing.</Empty>
      )}
    </div>
  )
}
