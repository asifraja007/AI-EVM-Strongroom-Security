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
  const { data, session } = useWorkspace(),
    { from, to, control, invalid } = usePeriod(),
    [compare, toggle] = useState(false)
  const current = windowData(data, from, to),
    items = current.incidents
  const prev = invalid ? '' : shift(from, -1 - (Date.parse(to) - Date.parse(from)) / 86400000)
  const previous = metrics(windowData(data, prev, from ? shift(from, -1) : '').incidents)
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
        <strong>{brand.name}</strong> · {brand.projectId} · {brand.title}
      </div>
      <div className="row between">
        <h1>{reports ? 'Reports' : 'Analytics'}</h1>
        {control}
      </div>
      {!invalid && (
        <>
          <div className="row">
            <span>
              {from} — {to}
            </span>
            <label className="no-print">
              <input type="checkbox" checked={compare} onChange={() => toggle(!compare)} />
              Compare preceding period
            </label>
            <button className="btn" onClick={exportFile}>
              Export CSV
            </button>
            <button className="btn" onClick={() => window.print()}>
              Print / Save PDF
            </button>
          </div>
          {compare && (
            <p className="muted">
              Previous period · {prev} — {shift(from, -1)}
            </p>
          )}
          <div className="metrics">
            {metrics(items).map((v, i) => (
              <div className="metric" key={i}>
                <span>{labels[i]}</span>
                <strong>{v}</strong>
                {compare && <small>Previous · {previous[i]}</small>}
              </div>
            ))}
          </div>
          {reports && (
            <div className="table-wrap" tabIndex={0} role="region" aria-label="Incident report">
              <table>
                <thead>
                  <tr>
                    <th>Incident</th>
                    <th>Time</th>
                    <th>Zone</th>
                    <th>Camera</th>
                    <th>Severity</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((i) => (
                    <tr key={i.id}>
                      <td>{i.id}</td>
                      <td>{format(i.time)}</td>
                      <td>{i.zone}</td>
                      <td>{i.camera}</td>
                      <td>{i.severity}</td>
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
