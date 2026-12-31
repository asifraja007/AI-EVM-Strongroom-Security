import { lazy, Suspense } from 'react'
import { Link } from 'react-router-dom'
import { Cctv, Siren, ScanLine, Activity } from 'lucide-react'
import { useWorkspace } from '../../hooks/workspace'
import { format } from '../../store/preferences'
import { isOpen } from '../../types/domain'
import { Empty } from '../../components/ui/Controls'
import Player from '../monitoring/Player'
import { Simulate } from '../incidents/Incidents'
import { Timeline } from '../incidents/Timeline'
import { usePeriod } from '../analytics/Period'
import { windowData } from '../analytics/stats'
const Charts = lazy(() => import('../../components/charts/Charts'))
export default function Overview() {
  const { data, operator } = useWorkspace(),
    { control, from, to, invalid } = usePeriod()
  const current = windowData(data, from, to),
    items = current.incidents
  const online = data.cameras.filter((c) => c.state === 'Online').length,
    offline = data.cameras.filter((c) => c.state === 'Offline').length,
    open = items.filter(isOpen),
    zones = data.zones.filter((z) => z.enabled)
  const health = data.health
  const critical = open.filter((i) => i.severity === 'Critical').length
  const systemState =
    health.engine === null || health.backend === null
      ? 'Unknown'
      : health.engine && health.backend && !offline
        ? 'Healthy'
        : 'Degraded'
  return (
    <div className="stack">
      <div className="row between">
        <h1>Overview</h1>
        <div className="row">
          {control}
          <Simulate />
        </div>
      </div>
      {!invalid && (
        <>
          <div className="metrics">
            <div className="metric">
              <Cctv size={18} />
              <span>Total cameras</span>
              <strong>{data.cameras.length}</strong>
              <small>
                <b data-level={online ? 'normal' : undefined}>{online}</b> online · <b>{offline}</b>{' '}
                offline · {data.cameras.length - online - offline} maintenance
              </small>
            </div>
            <div className="metric">
              <Siren size={18} />
              <span>Active incidents</span>
              <strong>{open.length}</strong>
              <small>
                <b data-level={critical ? 'critical' : undefined}>{critical}</b> critical ·{' '}
                {open.filter((i) => i.status === 'Acknowledged').length} acknowledged
              </small>
            </div>
            <Link className="metric" to="zones">
              <ScanLine size={18} />
              <span>Active zones</span>
              <strong>{zones.length}</strong>
              <small>View perimeters →</small>
            </Link>
            <Link className="metric" to="system-health">
              <Activity size={18} />
              <span>System health</span>
              <strong className={systemState === 'Degraded' ? 'health-warn' : ''}>{systemState}</strong>
              <small>Synced {format(data.sync, true)}</small>
            </Link>
          </div>
          <div className={operator ? 'split' : ''}>
            {operator && (
              <section className="panel">
                <div className="row between">
                  <h2>Live monitoring</h2>
                  <Link className="link" to="live">
                    All cameras →
                  </Link>
                </div>
                <div className="grid-feeds">
                  {data.cameras.slice(0, 4).map((c) => (
                    <Player key={c.id} camera={c} />
                  ))}
                  {!data.cameras.length && <Empty />}
                </div>
              </section>
            )}
            <Timeline items={items.slice(0, 4)} recent />
          </div>
          <div className="columns">
            <Timeline items={items} />
            <section className="panel">
              <h2>Active security zones</h2>
              {zones.map((z) => (
                <Link
                  className="list-item between"
                  key={z.id}
                  to={'zones?id=' + encodeURIComponent(z.id)}
                >
                  {z.name}
                  <small>
                    {z.camera} · {z.severity}
                  </small>
                </Link>
              ))}
              {!zones.length && <Empty />}
            </section>
          </div>
          <Suspense fallback={<div className="skeleton" />}>
            <Charts data={current} />
          </Suspense>
        </>
      )}
    </div>
  )
}
