import { Link } from 'react-router-dom'
import { format } from '../../store/preferences'
import { Badge, Empty } from '../../components/ui/Controls'
import type { Incident } from '../../types/domain'
export function Timeline({ items, recent = false }: { items: Incident[]; recent?: boolean }) {
  return (
    <section className="panel">
      <div className="row between">
        <h2>{recent ? 'Recent incidents' : 'Event timeline'}</h2>
        <Link className="link text-sm" to="/dashboard/incidents">
          View all →
        </Link>
      </div>
      {!items.length && <Empty />}
      {recent
        ? items.map((i) => (
            <Link className="list-item" key={i.id} to={'/dashboard/incidents?id=' + i.id}>
              <Badge value={i.severity} />
              <span>
                {i.zone}
                <small>
                  {i.camera} · {format(i.time)}
                </small>
              </span>
              <span className="ml-auto text-xs muted">{i.status}</span>
            </Link>
          ))
        : items
            .flatMap((i) => i.history.map((h) => ({ ...h, id: i.id })))
            .sort((a, b) => b.time - a.time)
            .slice(0, 7)
            .map((h, n) => (
              <Link key={n} className="list-item text-sm" to={'/dashboard/incidents?id=' + h.id}>
                <time className="muted shrink-0">{format(h.time)}</time>
                {h.id} · {h.text}
              </Link>
            ))}
    </section>
  )
}
