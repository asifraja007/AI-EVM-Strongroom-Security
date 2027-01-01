import { useT } from '../../config/language'
import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { Badge, Empty, Modal, Select } from '../../components/ui/Controls'
import { useWorkspace } from '../../hooks/workspace'
import { dateKey, format } from '../../store/preferences'
import { isOpen, severities, statuses, type Incident, type Status } from '../../types/domain'
import { Viewer } from '../media/Evidence'
export function Simulate() {
  const t = useT()

  const { data, save, session, operator, busy } = useWorkspace()
  const zone = data.zones.find(
    (z) => z.enabled && data.cameras.some((c) => c.id === z.camera && c.state === 'Online'),
  )
  if (!session.demo || !operator) return null
  return (
    <button
      disabled={busy || !zone}
      className="btn primary"
      title={t(
        zone ? 'Generate a simulated perimeter incident' : 'No active zone with a connected camera',
      )}
      onClick={() => zone && save({ op: 'simulate', value: zone.id }, 'Simulated breach recorded')}
    >
      {t('Simulate breach')}
    </button>
  )
}
function Detail({ item: i, close }: { item: Incident; close: () => void }) {
  const t = useT()

  const { data, busy, save, operator, session } = useWorkspace()
  const [note, set] = useState(''),
    [media, view] = useState('')
  const file = data.evidence.find((e) => e.id === media)
  async function update(text: string, patch: Partial<Incident> = {}) {
    return save({ op: 'incident', value: { ...i, ...patch }, note: text }, 'Incident updated')
  }
  function status(s: Status) {
    if (
      (s === 'Resolved' || s === 'False Positive' || i.severity === 'Critical') &&
      !confirm(t('Change {id} to {status}?').replace('{id}', i.id).replace('{status}', t(s)))
    )
      return
    void update(s, {
      status: s,
      ack: i.ack || Date.now(),
      resolved: s === 'Resolved' || s === 'False Positive' ? Date.now() : undefined,
    })
  }
  return (
    <Modal drawer title={i.id + ' · ' + t(i.classification || 'Perimeter crossing')} close={close}>
      <div className="stack">
        <div className="row">
          <Badge value={i.severity} />
          <Badge value={i.status} />
          <button
            className="link"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(i.id)
                toast.success(t('Reference copied'))
              } catch {
                toast.error(t('Clipboard unavailable'))
              }
            }}
          >
            {t('Copy ID')}
          </button>
        </div>
        <p>
          {i.zone} · {i.camera}
          <br />
          <small>{format(i.time)}</small>
        </p>
        {i.classification && (
          <>
            <p>
              {i.test ? t('Controlled test') + ' · ' : ''}
              {i.site} / {i.cameraName} · {i.zoneId} rev {i.revision}
            </p>
            <small>
              {t('Temporary track')} {i.track} · {t('HOG score')} {i.score} ·{' '}
              {t('Human review required')}
            </small>
            <Link className="link" to={'/dashboard/reports?incident=' + i.id}>
              {t('Incident report →')}
            </Link>
          </>
        )}
        <div className="row">
          {data.evidence
            .filter((e) => e.incident === i.id)
            .map((e) => (
              <button className="btn" key={e.id} onClick={() => view(e.id)}>
                {t('Preview')} {t(e.type).toLowerCase()}
              </button>
            ))}
        </div>
        {file && <Viewer item={file} close={() => view('')} />}
        {operator && isOpen(i) ? (
          <fieldset disabled={busy} className="stack">
            <label className="field">
              {t('Assigned officer')}
              <select
                value={i.assignee || ''}
                onChange={(e) => {
                  const assignee = e.target.value
                  void update(assignee ? 'Assigned to ' + assignee : 'Unassigned', { assignee })
                }}
              >
                <option value="">{t('Unassigned')}</option>
                {data.users
                  .filter((u) => u.enabled && u.role !== 'Auditor' && (!u.site || u.site === i.site))
                  .map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name}
                    </option>
                  ))}
              </select>
            </label>
            <label className="field">
              {t('Investigation notes')}
              <textarea maxLength={1000} value={note} onChange={(e) => set(e.target.value)} />
            </label>
            <button
              className="btn"
              disabled={!note.trim()}
              onClick={async () => {
                if (await update(note.trim())) set('')
              }}
            >
              {t('Add note')}
            </button>
            <div className="row">
              {i.status === 'New' && (
                <button className="btn primary" onClick={() => status('Acknowledged')}>
                  {t('Acknowledge')}
                </button>
              )}
              {i.status !== 'Investigating' && (
                <button className="btn" onClick={() => status('Investigating')}>
                  {t('Investigate')}
                </button>
              )}
              <button
                className="btn"
                disabled={!session.demo && i.status === 'New'}
                onClick={() => status('Resolved')}
              >
                {t('Resolve')}
              </button>
              <button
                className="btn"
                disabled={!session.demo && i.status === 'New'}
                onClick={() => status('False Positive')}
              >
                {t('False positive')}
              </button>
            </div>
          </fieldset>
        ) : (
          <p>
            {t('Assigned to')} {data.users.find((u) => u.id === i.assignee)?.name || t('no officer')}
          </p>
        )}
        {i.ack && (
          <small>
            {t('Acknowledged')} {format(i.ack)}{' '}
            {i.resolved && ' · ' + t('Closed') + ' ' + format(i.resolved)}
          </small>
        )}
        <h3>{t('Incident history')}</h3>
        {i.history
          .slice()
          .reverse()
          .map((h, n) => (
            <div key={n}>
              {h.text}
              <small className="block">
                {h.actor} · {format(h.time)}
              </small>
            </div>
          ))}
      </div>
    </Modal>
  )
}
export default function Incidents() {
  const t = useT()

  const { data } = useWorkspace()
  const [params, setParams] = useSearchParams()
  const [q, search] = useState(''),
    [camera, select] = useState('All cameras'),
    [level, filter] = useState('All severities'),
    [state, setState] = useState('All statuses'),
    [date, day] = useState(''),
    [sort, order] = useState('Newest'),
    [page, go] = useState(0)
  useEffect(() => {
    if (camera !== 'All cameras' && !data.cameras.some((c) => c.id === camera)) {
      select('All cameras')
      go(0)
    }
  }, [camera, data.cameras])
  const results = data.incidents
    .filter(
      (i) =>
        (i.id + i.zone + i.camera).toLowerCase().includes(q.toLowerCase()) &&
        (camera === 'All cameras' || camera === i.camera) &&
        (level === 'All severities' || i.severity === level) &&
        (state === 'All statuses' || i.status === state) &&
        (!date || dateKey(i.time) === date),
    )
    .sort((a, b) =>
      sort === 'Newest'
        ? b.time - a.time
        : sort === 'Oldest'
          ? a.time - b.time
          : severities.indexOf(b.severity) - severities.indexOf(a.severity),
    )
  const selected = data.incidents.find((i) => i.id === params.get('id'))
  const max = Math.max(0, Math.ceil(results.length / 10) - 1),
    current = Math.min(max, page)
  return (
    <div className="stack">
      <div className="row between">
        <h1>{t('Incidents')}</h1>
        <Simulate />
      </div>
      <div className="row" onChange={() => go(0)}>
        <input
          placeholder={t('Search incidents')}
          aria-label={t('Search incidents')}
          value={q}
          onChange={(e) => search(e.target.value)}
        />
        <Select
          label="Camera"
          items={['All cameras', ...data.cameras.map((c) => c.id)]}
          value={camera}
          set={select}
        />
        <Select label="Severity" items={['All severities', ...severities]} value={level} set={filter} />
        <Select label="Status" items={['All statuses', ...statuses]} value={state} set={setState} />
        <input
          type="date"
          aria-label={t('Incident date')}
          value={date}
          onChange={(e) => day(e.target.value)}
        />
        <Select label="Sort by" items={['Newest', 'Oldest', 'Severity']} value={sort} set={order} />
      </div>
      <div className="table-wrap" tabIndex={0} role="region" aria-label={t('Incident records')}>
        <table>
          <thead>
            <tr>
              {['Incident', 'Detected', 'Camera', 'Zone', 'Severity', 'Status', 'Assigned to'].map(
                (x) => (
                  <th key={x}>{t(x)}</th>
                ),
              )}
            </tr>
          </thead>
          <tbody>
            {results.slice(current * 10, current * 10 + 10).map((i) => (
              <tr key={i.id}>
                <td>
                  <button className="link" onClick={() => setParams({ id: i.id })}>
                    {i.id}
                  </button>
                </td>
                <td>{format(i.time)}</td>
                <td>{i.camera}</td>
                <td>{i.zone}</td>
                <td>
                  <Badge value={i.severity} />
                </td>
                <td>
                  <Badge value={i.status} />
                </td>
                <td>{data.users.find((u) => u.id === i.assignee)?.name || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!results.length && <Empty />}
      </div>
      <div className="row between">
        <span>{results.length} incidents</span>
        <div className="row">
          <button className="btn" disabled={!current} onClick={() => go(current - 1)}>
            {t('Previous')}
          </button>
          {current + 1} / {max + 1}
          <button className="btn" disabled={current >= max} onClick={() => go(current + 1)}>
            {t('Next')}
          </button>
        </div>
      </div>
      {selected && (
        <Detail key={selected.id} item={selected} close={() => setParams({}, { replace: true })} />
      )}
    </div>
  )
}
