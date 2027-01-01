import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useT } from '../../config/language'
import { useWorkspace } from '../../hooks/workspace'
import { request } from '../../services/api/http'
import { format } from '../../store/preferences'
import type { Entry } from '../../types/domain'
import { Empty } from './Controls'

type AuditResult = { entries: Entry[]; before?: number }
export function AuditLog({
  query = '',
  site = 'All sites',
  evidence,
}: {
  query?: string
  site?: string
  evidence?: string
}) {
  const t = useT()
  const { data, session } = useWorkspace()
  const [cursors, setCursors] = useState<number[]>([])
  const before = cursors.at(-1)
  const paged = !session.demo && !!data.historyVersion
  const params = new URLSearchParams({ q: query, limit: '50' })
  if (site !== 'All sites') params.set('site', site)
  if (evidence) params.set('evidence_id', evidence)
  if (before) params.set('before', String(before))
  const {
    data: page,
    error,
    refetch,
  } = useQuery({
    queryKey: ['audit', session.user.id, site, query, evidence, before],
    queryFn: ({ signal }) =>
      request<AuditResult>('audit-logs/page?' + params, 'GET', undefined, false, signal),
    enabled: paged,
    refetchInterval: paged && !before ? 10000 : false,
    gcTime: 0,
  })
  const local = paged
    ? []
    : data.audit.filter((h) =>
        evidence
          ? h.text.endsWith(' ' + evidence)
          : (h.actor + h.text).toLowerCase().includes(query.toLowerCase()),
      )
  const start = before ?? 0
  const next = paged ? page?.before : start + 50 < local.length ? start + 50 : undefined
  const rows = paged ? page?.entries : local.slice(start, start + 50)
  return (
    <section className="panel">
      <div className="row between">
        <button className="btn" disabled={!before} onClick={() => setCursors(cursors.slice(0, -1))}>
          {t('Previous')}
        </button>
        <span role="status">
          {t('Page')} {cursors.length + 1}
        </span>
        <button className="btn" disabled={!next} onClick={() => next && setCursors([...cursors, next])}>
          {t('Next')}
        </button>
      </div>
      {error && (
        <p role="alert">
          {t(error.message)}{' '}
          <button className="link" onClick={() => refetch()}>
            {t('Retry')}
          </button>
        </p>
      )}
      {!rows && !error && <p role="status">{t('Loading')}</p>}
      {rows?.length === 0 && <Empty />}
      {rows?.map((h, n) => (
        <div key={n} className="list-item">
          <span>
            <small>
              {format(h.time)} · {h.actor}
            </small>
            {h.text}
          </span>
        </div>
      ))}
    </section>
  )
}
