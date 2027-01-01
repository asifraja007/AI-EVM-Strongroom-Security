import { useT } from '../../config/language'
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
  const t = useT()

  const { data, operator } = useWorkspace(),
    { control, from, to, invalid } = usePeriod()
  const current = windowData(data, from, to)
  const online = data.cameras.filter((c) => c.state === 'Online').length,
    offline = data.cameras.filter((c) => c.state === 'Offline').length,
    open = data.incidents.filter(isOpen),
    degraded = data.cameras.filter(
      (c) => !['Offline', 'Online', 'Maintenance'].includes(c.state),
    ).length,
    zones = data.zones.filter((z) => z.enabled)
  const health = data.health
  const critical = open.filter((i) => i.severity === 'Critical').length
  const oldest = open.length ? open.reduce((time, i) => Math.min(time, i.time), Infinity) : 0
  const age = Math.max(0, Math.floor((data.sync - oldest) / 60000))
  const systemState =
    health.engine === null || health.backend === null
      ? 'Unknown'
      : health.engine && health.backend && !offline && !degraded && !health.pending && !health.warning
        ? 'Healthy'
        : 'Degraded'
  return (
    <div className="stack">
      <div className="row between">
        <h1>{t('Overview')}</h1>
        <div className="row">
          <Simulate />
        </div>
      </div>

      <div className="metrics">
        <div className="metric">
          <Cctv size={18} />
          <span>{t('Total cameras')}</span>
          <strong>{data.cameras.length}</strong>
          <small>
            <b data-level={online ? 'normal' : undefined}>{online}</b> {t('Online').toLowerCase()} ·{' '}
            <b>{offline}</b> {t('Offline').toLowerCase()}· {degraded} {t('Degraded').toLowerCase()} ·{' '}
            {data.cameras.length - online - offline - degraded} {t('Maintenance').toLowerCase()}
          </small>
        </div>
        <div className="metric">
          <Siren size={18} />
          <span>{t('Active incidents')}</span>
          <strong>{open.length}</strong>
          <small>
            <b data-level={critical ? 'critical' : undefined}>{critical}</b>{' '}
            {t('Critical').toLowerCase()} · {open.filter((i) => i.status === 'Acknowledged').length}{' '}
            {t('Acknowledged').toLowerCase()} · {open.filter((i) => !i.assignee).length}{' '}
            {t('Unassigned').toLowerCase()}
          </small>
        </div>
        <Link className="metric" to="zones">
          <ScanLine size={18} />
          <span>{t('Active zones')}</span>
          <strong>{zones.length}</strong>
          <small>{t('View perimeters →')}</small>
        </Link>
        <Link className="metric" to="system-health">
          <Activity size={18} />
          <span>{t('System health')}</span>
          <strong className={systemState === 'Degraded' ? 'health-warn' : ''}>{t(systemState)}</strong>
          <small>
            {t('Synced')} {format(data.sync, true)}
          </small>
        </Link>
      </div>
      {oldest > 0 && (
        <Link className="link" to={'incidents?id=' + open.find((i) => i.time === oldest)?.id}>
          {t('Oldest open incident')} · {Math.floor(age / 60)} h {age % 60} min {t('at last sync')} →
        </Link>
      )}
      <div className={operator ? 'split' : ''}>
        {operator && (
          <section className="panel">
            <div className="row between">
              <h2>{t('Live monitoring')}</h2>
              <Link className="link" to="live">
                {t('All cameras →')}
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
        <Timeline items={open} recent />
      </div>
      <div className="columns">
        <Timeline items={data.incidents} />
        <section className="panel">
          <h2>{t('Active security zones')}</h2>
          {zones.map((z) => (
            <Link className="list-item between" key={z.id} to={'zones?id=' + encodeURIComponent(z.id)}>
              {z.name}
              <small>
                {z.camera} · {t(z.severity)}
              </small>
            </Link>
          ))}
          {!zones.length && <Empty />}
        </section>
      </div>
      <div className="row between">
        <h2>{t('Historical activity')}</h2>
        {control}
      </div>
      {!invalid && (
        <Suspense fallback={<div className="skeleton" />}>
          <Charts data={current} />
        </Suspense>
      )}
    </div>
  )
}
