import { useT } from '../../config/language'
import { useSearchParams, Link } from 'react-router-dom'
import { Export } from './Export'
import { Select } from '../../components/ui/Controls'
import { severities, statuses } from '../../types/domain'
import { brand } from '../../config/brand'
import { useState } from 'react'
import { useWorkspace } from '../../hooks/workspace'
import Charts from '../../components/charts/Charts'
import { download } from '../monitoring/Player'
import { usePeriod } from './Period'
import { windowData, metrics, csv, shift } from './stats'
import { Badge, Empty } from '../../components/ui/Controls'
import { format } from '../../store/preferences'
export default function Analytics({ reports = false }: { reports?: boolean }) {
  const t = useT()

  const { data, session } = useWorkspace(),
    { from, to, control, invalid } = usePeriod(),
    [compare, toggle] = useState(false)
  const [params] = useSearchParams()
  const incident = reports ? params.get('incident') || undefined : undefined
  const [camera, selectCamera] = useState('All cameras'),
    [severity, level] = useState('All severities'),
    [status, choose] = useState('All statuses'),
    [zone, zoneSelect] = useState('All zones')
  const filter = {
    camera: data.cameras.some((c) => c.id === camera) ? camera : undefined,
    severity: severity === 'All severities' ? undefined : severity,
    status: status === 'All statuses' ? undefined : status,
    zone: data.incidents.some((i) => (i.zoneId || i.zone) === zone) ? zone : undefined,
  }
  const filtered = {
    ...data,
    incidents: data.incidents.filter((i) =>
      incident
        ? i.id === incident
        : (!filter.camera || i.camera === camera) &&
          (!filter.severity || severity === i.severity) &&
          (!filter.status || status === i.status) &&
          (!filter.zone || zone === (i.zoneId || i.zone)),
    ),
    availability: data.availability.filter((a) => !filter.camera || a.camera === camera),
  }
  const current = incident ? filtered : windowData(filtered, from, to),
    items = current.incidents
  const prev = invalid ? '' : shift(from, -1 - (Date.parse(to) - Date.parse(from)) / 86400000)
  const previous = metrics(windowData(filtered, prev, from ? shift(from, -1) : '').incidents)
  const labels = ['Incidents', 'Mean response', 'Mean resolution', 'False positive rate']
  function exportFile() {
    const rows = [
      [brand.name, brand.projectId, session.demo ? 'Simulated' : 'Live', from, to],
      labels,
      metrics(items),
      ['Incident', 'Camera', 'Zone', 'Time (UTC)', 'Severity', 'Status'],
      ...items.map((i) => [
        i.id,
        i.camera,
        i.zone,
        new Date(i.time).toISOString(),
        i.severity,
        i.status,
      ]),
    ]
    download(
      new Blob([csv(rows)], { type: 'text/csv' }),
      brand.name.toLowerCase() + '-' + from + '.csv',
    )
  }
  return (
    <div className="stack">
      <div className="report-identity">
        <strong>{brand.name}</strong> · {brand.projectId} · {brand.title}{' '}
        {session.demo ? '· ' + t('Simulated') : ''}
      </div>
      <div className="row between">
        <h1>{t(reports ? 'Reports' : 'Analytics')}</h1>
        {incident ? (
          <Link to="/dashboard/reports" className="link">
            {t('All reports')}
          </Link>
        ) : (
          control
        )}
      </div>
      {!incident && (
        <div className="row no-print">
          <Select
            label="Camera"
            items={['All cameras', ...data.cameras.map((c) => c.id)]}
            value={filter.camera || 'All cameras'}
            set={selectCamera}
          />
          <Select
            label="Zone"
            items={['All zones', ...new Set(data.incidents.map((i) => i.zoneId || i.zone))]}
            value={filter.zone || 'All zones'}
            set={zoneSelect}
          />
          <Select
            label="Severity"
            items={['All severities', ...severities]}
            value={severity}
            set={level}
          />
          <Select label="Status" items={['All statuses', ...statuses]} value={status} set={choose} />
        </div>
      )}
      {!invalid && (
        <>
          <div className="row">
            <span>{incident || from + ' — ' + to}</span>
            {!incident && (
              <label className="no-print">
                <input type="checkbox" checked={compare} onChange={() => toggle(!compare)} />
                {t('Compare preceding period')}
              </label>
            )}
            {!session.demo ? (
              <Export key={incident} from={from} to={to} incident={incident} filter={filter} />
            ) : (
              <>
                {' '}
                <button className="btn" onClick={exportFile}>
                  {t('Export CSV')}
                </button>
                <button className="btn" onClick={() => window.print()}>
                  {t('Print / Save PDF')}
                </button>
              </>
            )}
          </div>
          {compare && (
            <p className="muted">
              {t('Previous period')} · {prev} — {shift(from, -1)}
            </p>
          )}
          <div className="metrics">
            {metrics(items).map((v, i) => (
              <div className="metric" key={i}>
                <span>{t(labels[i])}</span>
                <strong>{v}</strong>
                {compare && (
                  <small>
                    {t('Previous')} · {previous[i]}
                  </small>
                )}
              </div>
            ))}
          </div>
          {reports && (
            <div className="table-wrap" tabIndex={0} role="region" aria-label={t('Incident report')}>
              <table>
                <thead>
                  <tr>
                    <th>{t('Incident')}</th>
                    <th>{t('Time')}</th>
                    <th>{t('Zone')}</th>
                    <th>{t('Camera')}</th>
                    <th>{t('Severity')}</th>
                    <th>{t('Status')}</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((i) => (
                    <tr key={i.id}>
                      <td>{i.id}</td>
                      <td>{format(i.time)}</td>
                      <td>{i.zone}</td>
                      <td>{i.camera}</td>
                      <td>{t(i.severity)}</td>
                      <td>
                        <Badge value={i.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!items.length && <Empty />}
            </div>
          )}
          <Charts data={current} full />
        </>
      )}
    </div>
  )
}
