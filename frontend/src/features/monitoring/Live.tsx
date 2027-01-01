import { useT, translate } from '../../config/language'
import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { useWorkspace } from '../../hooks/workspace'
import { usePrefs } from '../../store/preferences'
import { Empty, Select } from '../../components/ui/Controls'
import { isOpen } from '../../types/domain'
import { Timeline } from '../incidents/Timeline'
import Player from './Player'
function Webcam({ close }: { close: () => void }) {
  const t = useT()
  const ref = useRef<HTMLVideoElement>(null)
  useEffect(() => {
    let active = true,
      stream: MediaStream | undefined
    function stop() {
      stream?.getTracks().forEach((t) => t.stop())
    }
    async function open() {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false })
        if (!active) {
          stop()
          return
        }
        ref.current!.srcObject = stream
      } catch {
        if (active) {
          toast.error(translate('Camera unavailable. Check browser permissions.'))
          close()
        }
      }
    }
    void open()
    return () => {
      active = false
      stop()
    }
  }, [close])
  return (
    <div className="panel stack">
      <div className="row between">
        {t('Local preview · No recording')}
        <button className="btn" onClick={close}>
          {t('Close webcam')}
        </button>
      </div>
      <video ref={ref} className="max-h-96" muted autoPlay playsInline />
    </div>
  )
}
export default function Live({ command = false }: { command?: boolean }) {
  const t = useT()

  const { data, session } = useWorkspace(),
    [params, setParams] = useSearchParams()
  const storageKey = 'mat-layout-' + (session.demo ? 'demo-' : '') + session.user.id
  const [saved] = useState<{ size: string; order: string[]; picked: string[]; custom: boolean }>(() => {
    try {
      const record = JSON.parse(localStorage.getItem(storageKey) || 'null')
      if (
        record &&
        Array.isArray(record.order) &&
        Array.isArray(record.picked) &&
        ['1', '4', '9', '16'].includes(record.size)
      )
        return record
    } catch {
      toast.error(t('Saved layout unavailable'))
    }
    return { size: '4', order: [], picked: [], custom: false }
  })
  const [q, search] = useState(''),
    [area, filter] = useState('All zones'),
    [size, setSize] = useState(params.has('camera') ? '1' : saved.size),
    [web, preview] = useState(false),
    [show, toggle] = useState(true),
    [page, change] = useState(0)
  const feeds = useRef<HTMLDivElement>(null)
  const site = usePrefs((s) => s.site)
  useEffect(() => {
    change(0)
    filter('All zones')
  }, [site])
  const [custom, customize] = useState(!params.has('camera') && saved.custom)
  const [picked, choose] = useState<string[]>(saved.picked)
  const [order, arrange] = useState<string[]>(saved.order)
  const rank = (id: string) => (order.includes(id) ? order.indexOf(id) : order.length)
  const list = data.cameras
    .slice()
    .sort((a, b) => rank(a.id) - rank(b.id))
    .filter(
      (c) =>
        (!custom || picked.includes(c.id)) &&
        (area === 'All zones' || area === c.area) &&
        (c.name + c.id).toLowerCase().includes(q.toLowerCase()),
    )
  useEffect(() => {
    if (params.has('camera')) {
      setSize('1')
      customize(false)
    }
  }, [params])
  const current = Math.max(
    0,
    list.findIndex((c) => c.id === params.get('camera')),
  )
  const gridPage = Math.min(page, Math.max(0, Math.ceil(list.length / Number(size)) - 1))
  const start = size === '1' ? current : gridPage * Number(size)
  const visible = list.slice(start, start + Number(size))
  const close = useRef(() => preview(false))
  return (
    <div className="stack">
      <div className="row between">
        <h1>{t(command ? 'Command Center' : 'Live Monitoring')}</h1>
        <button className="btn" onClick={() => preview(!web)}>
          {t(web ? 'Stop preview' : 'Preview webcam')}
        </button>
      </div>
      {command && (
        <section className="panel">
          <div className="row between">
            <h2>
              {t('Open incidents')} · {data.incidents.filter(isOpen).length}
            </h2>
            <small>
              {data.cameras.filter((c) => c.state === 'Online').length} / {data.cameras.length}{' '}
              {t('Online').toLowerCase()}
            </small>
          </div>
        </section>
      )}
      {!session.demo && (
        <small>
          {t(
            'RX is server receipt time for the last changed frame. Camera capture time is unavailable. Track labels show detector scores.',
          )}
        </small>
      )}
      {web && <Webcam close={close.current} />}
      <div className="row controls">
        <input
          aria-label={t('Search cameras')}
          placeholder={t('Search cameras')}
          value={q}
          onChange={(e) => {
            search(e.target.value)
            change(0)
          }}
        />
        <Select
          label="Zone"
          items={['All zones', ...new Set(data.cameras.map((c) => c.area))]}
          value={area}
          set={(v) => {
            filter(v)
            change(0)
          }}
        />
        <div className="segments" role="group" aria-label={t('Monitor layout')}>
          {['1', '4', '9', '16'].map((v, i) => (
            <button
              className="btn"
              aria-pressed={v === size}
              key={v}
              onClick={() => {
                setSize(v)
                change(0)
              }}
            >
              {t(['Single', '2 × 2', '3 × 3', '4 × 4'][i])}
            </button>
          ))}
        </div>
        {size !== '1' && (
          <label>
            <input
              type="checkbox"
              checked={custom}
              onChange={() => {
                customize(!custom)
                change(0)
              }}
            />{' '}
            {t('Custom grid')}
          </label>
        )}
        {size !== '1' && (
          <button
            className="btn"
            onClick={() => {
              try {
                localStorage.setItem(storageKey, JSON.stringify({ order, custom, picked, size }))
                toast.success(t('Camera layout saved for this device'))
              } catch {
                toast.error(t('Storage unavailable'))
              }
            }}
          >
            {t('Save order')}
          </button>
        )}
        <label>
          <input type="checkbox" checked={show} onChange={() => toggle(!show)} />
          {t('Overlays')}
        </label>
        <button
          className="btn"
          onClick={() =>
            feeds.current?.requestFullscreen
              ? feeds.current.requestFullscreen().catch(() => toast.error(t('Fullscreen unavailable')))
              : toast.error(t('Fullscreen unavailable'))
          }
        >
          {t('Fullscreen grid')}
        </button>
      </div>
      {custom && (
        <div className="row panel">
          {data.cameras.map((c) => (
            <label key={c.id}>
              <input
                type="checkbox"
                checked={picked.includes(c.id)}
                onChange={() =>
                  choose(picked.includes(c.id) ? picked.filter((id) => id !== c.id) : [...picked, c.id])
                }
              />
              {c.name}
            </label>
          ))}
        </div>
      )}
      {size === '1' && list.length > 0 && (
        <select
          aria-label={t('Camera')}
          value={list[current].id}
          onChange={(e) => setParams({ camera: e.target.value })}
        >
          {list.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      )}
      <div ref={feeds} className={'grid-feeds n' + size}>
        {visible.map((c, index) => (
          <div
            key={c.id}
            className="feed-slot"
            draggable={size !== '1'}
            onDragStart={(e) => e.dataTransfer.setData('text/plain', c.id)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault()
              const from = e.dataTransfer.getData('text/plain')
              if (!visible.some((x) => x.id === from)) return
              const ids = list.map((x) => x.id)
              ids.splice(start + index, 0, ...ids.splice(ids.indexOf(from), 1))
              arrange(ids)
            }}
            onKeyDown={(e) => {
              if (!e.altKey || !['ArrowLeft', 'ArrowRight'].includes(e.key)) return
              const ids = list.map((x) => x.id),
                i = start + index,
                j = i + (e.key === 'ArrowLeft' ? -1 : 1)
              if (ids[j]) {
                e.preventDefault()
                ;[ids[i], ids[j]] = [ids[j], ids[i]]
                arrange(ids)
              }
            }}
          >
            <Player camera={c} overlays={show} selected={size === '1'} />
          </div>
        ))}
        {!visible.length && <Empty />}
      </div>
      {size !== '1' && (
        <div className="row">
          <button className="btn" disabled={!gridPage} onClick={() => change(gridPage - 1)}>
            {t('Previous')}
          </button>
          <button
            className="btn"
            disabled={start + Number(size) >= list.length}
            onClick={() => change(gridPage + 1)}
          >
            {t('Next')}
          </button>
        </div>
      )}
      <Timeline
        recent={command}
        items={data.incidents
          .filter((i) => (!command || isOpen(i)) && visible.some((c) => c.id === i.camera))
          .slice(0, 8)}
      />
    </div>
  )
}
