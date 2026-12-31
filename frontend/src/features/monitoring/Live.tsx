import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { useWorkspace } from '../../hooks/workspace'
import { usePrefs } from '../../store/preferences'
import { Empty, Select } from '../../components/ui/Controls'
import { Timeline } from '../incidents/Timeline'
import Player from './Player'
function Webcam({ close }: { close: () => void }) {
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
          toast.error('Camera unavailable. Check browser permissions.')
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
        Local preview · No recording
        <button className="btn" onClick={close}>
          Close webcam
        </button>
      </div>
      <video ref={ref} className="max-h-96" muted autoPlay playsInline />
    </div>
  )
}
export default function Live() {
  const { data } = useWorkspace(),
    [params, setParams] = useSearchParams()
  const [q, search] = useState(''),
    [area, filter] = useState('All zones'),
    [size, setSize] = useState(params.has('camera') ? '1' : '4'),
    [web, preview] = useState(false),
    [show, toggle] = useState(true),
    [page, change] = useState(0)
  const feeds = useRef<HTMLDivElement>(null)
  const site = usePrefs((s) => s.site)
  useEffect(() => {
    change(0)
    filter('All zones')
  }, [site])
  const list = data.cameras.filter(
    (c) =>
      (area === 'All zones' || area === c.area) &&
      (c.name + c.id).toLowerCase().includes(q.toLowerCase()),
  )
  useEffect(() => {
    if (params.has('camera')) setSize('1')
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
        <h1>Live Monitoring</h1>
        <button className="btn" onClick={() => preview(!web)}>
          {web ? 'Stop preview' : 'Preview webcam'}
        </button>
      </div>
      {web && <Webcam close={close.current} />}
      <div className="row controls">
        <input
          aria-label="Search cameras"
          placeholder="Search cameras"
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
        <div className="segments" role="group" aria-label="Monitor layout">
          {['1', '4', '9'].map((v, i) => (
            <button
              className="btn"
              aria-pressed={v === size}
              key={v}
              onClick={() => {
                setSize(v)
                change(0)
              }}
            >
              {['Single', '2 × 2', '3 × 3'][i]}
            </button>
          ))}
        </div>
        <label>
          <input type="checkbox" checked={show} onChange={() => toggle(!show)} />
          Overlays
        </label>
        <button
          className="btn"
          onClick={() =>
            feeds.current?.requestFullscreen
              ? feeds.current.requestFullscreen().catch(() => toast.error('Fullscreen unavailable'))
              : toast.error('Fullscreen unavailable')
          }
        >
          Fullscreen grid
        </button>
      </div>
      {size === '1' && list.length > 0 && (
        <select
          aria-label="Camera"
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
        {visible.map((c) => (
          <Player camera={c} key={c.id} overlays={show} selected={size === '1'} />
        ))}
        {!visible.length && <Empty />}
      </div>
      {size !== '1' && (
        <div className="row">
          <button className="btn" disabled={!gridPage} onClick={() => change(gridPage - 1)}>
            Previous
          </button>
          <button
            className="btn"
            disabled={start + Number(size) >= list.length}
            onClick={() => change(gridPage + 1)}
          >
            Next
          </button>
        </div>
      )}
      <Timeline
        items={data.incidents.filter((i) => visible.some((c) => c.id === i.camera)).slice(0, 8)}
      />
    </div>
  )
}
