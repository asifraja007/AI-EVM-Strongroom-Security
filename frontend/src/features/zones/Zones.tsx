import { useT } from '../../config/language'
import { useCallback, useEffect, useState, useRef } from 'react'
import { useBlocker, useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { useWorkspace } from '../../hooks/workspace'
import { severities, type Point, type Zone } from '../../types/domain'
import { Empty, Select } from '../../components/ui/Controls'
import { Frames } from '../monitoring/Frames'
import { normalized, validBoundary, testPath } from './polygon'
import { frame } from '../monitoring/Player'
function blank(camera: string): Zone {
  return { id: '', camera, name: '', points: [], severity: 'High', enabled: true }
}
export default function Zones() {
  const t = useT()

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
    [path, walk] = useState<Point[]>([]),
    [preview, toggle] = useState(false)
  const drag = useRef<{ index: number; points: Point[] } | null>(null)
  const dirty = JSON.stringify(base) !== JSON.stringify(draft)
  const blocker = useBlocker(dirty)
  useEffect(() => {
    if (blocker.state === 'blocked') {
      if (confirm(t('Discard unsaved zone edits?'))) blocker.proceed()
      else blocker.reset()
    }
  }, [blocker, t])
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
  const line = draft.kind === 'Line',
    Shape = line ? 'polyline' : 'polygon'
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
    if (!dirty || confirm(t('Discard unsaved zone edits?'))) resetDraft(z)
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
    if (!!draft.start !== !!draft.end || (draft.start && draft.start === draft.end))
      return toast.error(t('Provide two distinct UTC times or clear both.'))
    if (
      (draft.tolerance ?? 0) < 0 ||
      (draft.tolerance ?? 0) > 0.1 ||
      (draft.dwell ?? 0) < 0 ||
      (draft.dwell ?? 0) > 86400 ||
      !Number.isInteger(draft.dwell ?? 0)
    )
      return toast.error(t('Check tolerance and dwell time.'))
    if (!validBoundary(points, draft.kind) || !draft.name.trim())
      return toast.error(
        line
          ? t('Name the zone and draw a line between two distinct points.')
          : t('Name the zone and draw a non-intersecting polygon with at least three points.'),
      )
    if (!session.demo && !confirm(t('Save this perimeter revision for monitoring?'))) return
    const value = { ...draft, id: draft.id || 'Z-' + Date.now(), name: draft.name.trim() }
    if (await save({ op: 'zone', create: !draft.id, value }, 'Zone saved'))
      resetDraft(session.demo ? value : { ...value, revision: (draft.revision ?? 0) + 1 })
  }
  function position(e: React.PointerEvent<SVGSVGElement>) {
    const r = e.currentTarget.getBoundingClientRect()
    return normalized((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height)
  }
  if (!data.cameras.length) return <Empty>{t('No cameras configured.')}</Empty>
  return (
    <div className="stack">
      <h1>{t('Perimeter Zones')}</h1>
      <div className="row">
        <select
          aria-label={t('Camera')}
          value={c?.id || ''}
          onChange={(e) =>
            load(data.zones.find((z) => z.camera === e.target.value) || blank(e.target.value))
          }
        >
          {!c && <option value="">{t('Choose a camera')}</option>}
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
            {t('New zone')}
          </button>
        )}
      </div>
      {c ? (
        <div className="split">
          <section className="panel stack content-start">
            <div className="row between">
              <h2>{t(preview ? 'Preview' : 'Restricted boundary')}</h2>
              {dirty && <span className="micro">{t('Unsaved')}</span>}
            </div>
            <div
              className="boundary"
              style={c.resolution ? { aspectRatio: c.resolution.replace('x', ' / ') } : undefined}
            >
              {session.demo ? (
                <img src={frame(c)} alt={c.name} />
              ) : c.transport === 'frames' && c.stream ? (
                <Frames key={c.id} camera={c} full />
              ) : c.stream ? (
                <video src={c.stream} muted playsInline autoPlay />
              ) : (
                <Empty>{t('Stream unavailable')}</Empty>
              )}
              <svg
                viewBox="0 0 800 450"
                preserveAspectRatio="none"
                aria-label={t('Zone drawing area')}
                onPointerDown={(e) => {
                  if (preview) {
                    walk(path.length === 2 ? [position(e)] : [...path, position(e)])
                    return
                  }
                  if (editing && e.target === e.currentTarget && points.length < (line ? 2 : 64))
                    change([...points, position(e)])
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
                {preview && path.map(([x, y], i) => <circle key={i} cx={x * 800} cy={y * 450} r={8} />)}
                {preview && path.length === 2 && (
                  <line
                    x1={path[0][0] * 800}
                    x2={path[1][0] * 800}
                    y1={path[0][1] * 450}
                    y2={path[1][1] * 450}
                    stroke="white"
                    strokeDasharray="8 6"
                    strokeWidth={3}
                  />
                )}
                <Shape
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
                      aria-label={t('Vertex') + ' ' + (i + 1)}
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
              {points.length} {t('points')} ·{' '}
              {editing
                ? t(
                    'Click to add points. Drag or use arrow keys to adjust. Delete removes a focused point.',
                  )
                : t('Preview only')}
            </p>
            {preview && (
              <p role="status">
                {t('Geometry test only · No incidents')} · {testPath(points, path, draft.kind)}
              </p>
            )}
            {editing && (
              <div className="row">
                <button
                  className="btn"
                  disabled={points.length >= (line ? 2 : 64)}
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
                  {t('Add point')}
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
                  {t('Undo')}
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
                  {t('Redo')}
                </button>
                <button
                  className="btn"
                  disabled={!points.length}
                  onClick={() => change(points.slice(0, -1))}
                >
                  {t('Remove last')}
                </button>
                <button className="btn" onClick={() => resetDraft(base)}>
                  {t('Reset')}
                </button>
                <button className="btn" onClick={() => change([])}>
                  {t('Clear')}
                </button>
              </div>
            )}
          </section>
          <div className="panel stack content-start">
            <fieldset disabled={!editing || busy} className="stack">
              <label className="field">
                {t('Zone name')}
                <input
                  value={draft.name}
                  maxLength={70}
                  onChange={(e) => set({ ...draft, name: e.target.value })}
                />
              </label>
              <div className="row">
                <label className="field">
                  {t('Shape')}
                  <Select
                    label="Shape"
                    items={['Polygon', 'Line']}
                    value={draft.kind || 'Polygon'}
                    set={(v) => {
                      if (!points.length || confirm(t('Clear points to change shape?'))) {
                        set({ ...draft, kind: v as Zone['kind'], points: [], dwell: 0 })
                        record([])
                        redo([])
                      }
                    }}
                  />
                </label>
                <label className="field">
                  {t('Direction')}
                  <Select
                    label="Direction"
                    items={['Both', 'Entry', 'Exit']}
                    value={draft.direction || 'Both'}
                    set={(v) => set({ ...draft, direction: v as Zone['direction'] })}
                  />
                </label>
              </div>
              {line && (
                <small>
                  {t('Entry crosses to the right of the directed line from vertex 1 to 2.')}
                </small>
              )}
              <label className="field">
                {t('Severity')}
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
                {t('Enabled')}
              </label>
              <details>
                <summary>
                  {t('Monitoring rules')} {draft.revision ? '· Revision ' + draft.revision : ''}
                </summary>
                <div className="stack">
                  <label className="field">
                    {t('Boundary tolerance (0–0.1)')}
                    <input
                      type="number"
                      step=".001"
                      min={0}
                      max={0.1}
                      value={draft.tolerance ?? 0.005}
                      onChange={(e) => set({ ...draft, tolerance: Number(e.target.value) })}
                    />
                  </label>
                  {!line && (
                    <label className="field">
                      {t('Dwell seconds (0 disables)')}
                      <input
                        type="number"
                        min={0}
                        max={86400}
                        value={draft.dwell ?? 0}
                        onChange={(e) => set({ ...draft, dwell: Number(e.target.value) })}
                      />
                    </label>
                  )}
                  {(['start', 'end'] as const).map((k) => (
                    <label className="field" key={k}>
                      {t(k === 'start' ? 'Daily start' : 'Daily end')} · UTC
                      <input
                        type="time"
                        value={draft[k] || ''}
                        onChange={(e) => set({ ...draft, [k]: e.target.value || undefined })}
                      />
                    </label>
                  ))}
                  <small>{t('Both times blank means continuous monitoring.')}</small>
                </div>
              </details>
            </fieldset>
            {operator && (
              <>
                <button
                  className="btn"
                  onClick={() => {
                    walk([])
                    toggle(!preview)
                  }}
                >
                  {t(preview ? 'Edit boundary' : 'Preview')}
                </button>
                <button
                  className="btn primary"
                  disabled={busy || !dirty || (!session.demo && !c.stream)}
                  onClick={commit}
                >
                  {t('Save configuration')}
                </button>
                {draft.id && (
                  <button
                    className="btn"
                    onClick={() =>
                      set({
                        ...draft,
                        id: '',
                        revision: undefined,
                        name: draft.name.slice(0, 60) + ' copy',
                        enabled: false,
                      })
                    }
                  >
                    {t('Duplicate zone')}
                  </button>
                )}
                {draft.id && (
                  <button
                    className="btn destructive"
                    disabled={busy}
                    onClick={async () => {
                      if (
                        confirm(t('Delete this zone?')) &&
                        (await save({ op: 'delete', value: draft.id }, 'Zone deleted'))
                      )
                        resetDraft(blank(c.id))
                    }}
                  >
                    {t('Delete zone')}
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      ) : (
        <Empty>
          {t('Select a camera at this site or return to the previous site to resume editing.')}
        </Empty>
      )}
    </div>
  )
}
