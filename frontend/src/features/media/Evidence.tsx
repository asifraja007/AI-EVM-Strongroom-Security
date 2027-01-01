import { AuditLog } from '../../components/ui/AuditLog'
import { useT } from '../../config/language'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { useWorkspace } from '../../hooks/workspace'
import { dateKey, format } from '../../store/preferences'
import type { Evidence as FileInfo } from '../../types/domain'
import { Empty, Modal, Select } from '../../components/ui/Controls'
import { download, frame } from '../monitoring/Player'
import { request } from '../../services/api/http'
export function Viewer({ item, close }: { item: FileInfo; close: () => void }) {
  const t = useT()

  const { session, data, admin, save } = useWorkspace()
  const [zoom, scale] = useState(1),
    [url, set] = useState(''),
    [error, fail] = useState(false),
    [retry, attempt] = useState(0)
  const c = data.cameras.find((c) => c.id === item.camera)
  const video = item.type === 'Video'
  const path = 'evidence/' + encodeURIComponent(item.id) + '/content'
  const allowed = admin
  useEffect(() => {
    let active = true,
      local = ''
    async function open() {
      try {
        if (session.demo) {
          if (!c) throw Error()
          if ((await save({ op: 'access', value: item.id, download: false }, '')) && active)
            set(video ? '/images/crossing.webm' : frame(c))
        } else {
          const blob = await request<Blob>(path, 'GET', undefined, true)
          if (active) {
            local = URL.createObjectURL(blob)
            set(local)
          }
        }
      } catch {
        if (active) fail(true)
      }
    }
    void open()
    return () => {
      active = false
      if (local) URL.revokeObjectURL(local)
    }
    // Log a single access on entry, not on subsequent cache updates.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item.id, retry])
  async function get() {
    try {
      if (!confirm(t('Download this evidence to this device?'))) return
      if (session.demo && !(await save({ op: 'access', value: item.id, download: true }, ''))) return
      const blob = session.demo
        ? await (await fetch(url)).blob()
        : await request<Blob>(path + '?download=1', 'GET', undefined, true)
      download(blob, item.id + '.' + (video ? 'webm' : 'webp'))
      toast.success(t('Download started'))
    } catch {
      toast.error(t('Download denied or unavailable.'))
    }
  }
  return (
    <Modal title={t(item.type) + ' · ' + item.id} close={close}>
      <div className="stack">
        {!session.demo && video && (
          <small>
            {item.id.startsWith('SOURCE-')
              ? t('Original test recording')
              : t('Sampled video · Timing approximate')}
          </small>
        )}
        {error ? (
          <button
            className="btn"
            onClick={() => {
              fail(false)
              attempt(retry + 1)
            }}
          >
            {t('Preview unavailable · Retry')}
          </button>
        ) : url ? (
          <div className="overflow-auto max-h-96">
            {video ? (
              <video
                style={{ width: zoom * 100 + '%', maxWidth: 'none' }}
                controls
                src={url}
                onError={() => fail(true)}
              />
            ) : (
              <img
                src={url}
                alt={item.camera + ' capture'}
                style={{ width: zoom * 100 + '%', maxWidth: 'none' }}
                onError={() => fail(true)}
              />
            )}
          </div>
        ) : (
          <div className="skeleton" />
        )}
        <div className="row">
          <button className="btn" disabled={zoom === 1} onClick={() => scale(zoom - 1)}>
            {t('Zoom out')}
          </button>
          <button className="btn" disabled={zoom === 4} onClick={() => scale(zoom + 1)}>
            {t('Zoom in')}
          </button>
          {allowed && (
            <button className="btn" disabled={!url} onClick={get}>
              {t('Download')}
            </button>
          )}
        </div>
        <p>
          {c?.name} · {format(item.time)}
          <br />
          <Link className="link" to={'/dashboard/incidents?id=' + item.incident}>
            {item.incident}
          </Link>
        </p>
        {!session.demo && item.integrity && (
          <p>
            {t('Integrity')} ·{' '}
            {t(url && !error ? 'Verified on access' : error ? 'Preview unavailable' : item.integrity)}
          </p>
        )}
        {(session.demo || session.user.role !== 'Security Officer') && (url || error) && (
          <>
            <h3>{t('Access history')}</h3>
            <AuditLog key={item.id} evidence={item.id} />
          </>
        )}
      </div>
    </Modal>
  )
}
export default function Evidence() {
  const t = useT()

  const { session, data } = useWorkspace()
  const [page, go] = useState(0)
  const [q, search] = useState(''),
    [grid, toggle] = useState(true),
    [type, pick] = useState('All media'),
    [date, day] = useState(''),
    [item, view] = useState<FileInfo>()
  const items = data.evidence.filter(
    (e) =>
      (type === 'All media' || e.type === type) &&
      (!date || date === dateKey(e.time)) &&
      (e.id + e.camera + e.incident).toLowerCase().includes(q.toLowerCase()),
  )
  const total = Math.max(1, Math.ceil(items.length / 24))
  const current = Math.min(total - 1, page)
  return (
    <div className="stack">
      <div className="row between">
        <h1>{t('Evidence')}</h1>
        <button className="btn" onClick={() => toggle(!grid)}>
          {t(grid ? 'List view' : 'Grid view')}
        </button>
      </div>
      <div className="row" onChange={() => go(0)}>
        <input
          aria-label={t('Search evidence')}
          placeholder={t('Camera or incident ID')}
          value={q}
          onChange={(e) => search(e.target.value)}
        />
        <Select label="Media type" value={type} set={pick} items={['All media', 'Image', 'Video']} />
        <input
          aria-label={t('Capture date')}
          type="date"
          value={date}
          onChange={(e) => day(e.target.value)}
        />
      </div>
      {!items.length && <Empty />}
      <div className={grid ? 'gallery' : ''}>
        {items.slice(current * 24, (current + 1) * 24).map((e) => {
          const c = data.cameras.find((c) => c.id === e.camera)
          return (
            <button
              className={grid ? 'panel text-left' : 'list-item w-full text-left'}
              key={e.id}
              onClick={() => view(e)}
            >
              {grid && session.demo && c && (
                <img loading="lazy" className="mb-3" alt="" src={frame(c)} />
              )}
              <strong>
                {t(e.type)} · {e.incident}
              </strong>
              <small className="block">
                {e.camera} · {format(e.time)} {t(e.integrity || '')}
              </small>
            </button>
          )
        })}
      </div>
      {total > 1 && (
        <div className="row between">
          <button className="btn" disabled={!current} onClick={() => go(current - 1)}>
            {t('Previous')}
          </button>
          <span role="status">
            {current + 1} / {total}
          </span>
          <button className="btn" disabled={current + 1 === total} onClick={() => go(current + 1)}>
            {t('Next')}
          </button>
        </div>
      )}
      {item && items.some((i) => i.id === item.id) && (
        <Viewer item={item} close={() => view(undefined)} />
      )}
    </div>
  )
}
