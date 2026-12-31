import { useEffect, useRef, useState } from 'react'
import { Camera as Snapshot, Maximize2, VideoOff, RefreshCw } from 'lucide-react'
import { toast } from 'sonner'
import { Link } from 'react-router-dom'
import { format } from '../../store/preferences'
import { isOpen, type Camera } from '../../types/domain'
import { useWorkspace } from '../../hooks/workspace'
import './player.css'
export function frame(c: Camera) {
  return '/images/cam' + (c.image ?? 0) + '.webp'
}
export function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob),
    a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 10000)
}
export default function Player({
  camera: c,
  overlays = true,
  selected = false,
}: {
  camera: Camera
  overlays?: boolean
  selected?: boolean
}) {
  const { session, data, save, admin } = useWorkspace()
  const ref = useRef<HTMLDivElement>(null)
  const [state, set] = useState<'Loading' | 'Ready' | 'Reconnecting' | 'Failed'>('Loading'),
    [retry, attempt] = useState(0),
    [time, tick] = useState(Date.now)
  const online = c.state === 'Online'
  const critical = data.incidents.find(
    (incident) => incident.camera === c.id && incident.severity === 'Critical' && isOpen(incident),
  )
  const simulated = session.demo,
    clip = simulated && c.image === 0
  useEffect(() => {
    const t = setInterval(() => tick(Date.now()), 1000)
    return () => clearInterval(t)
  }, [])
  function snapshot() {
    const src = ref.current?.querySelector('img,video') as HTMLImageElement | HTMLVideoElement
    if (!src) return
    const canvas = document.createElement('canvas')
    canvas.width = 1280
    canvas.height = 720
    try {
      canvas.getContext('2d')!.drawImage(src, 0, 0, 1280, 720)
      canvas.toBlob((b) => {
        if (b) {
          download(b, c.id + '-' + time + '.png')
          toast.success('Snapshot saved locally')
        }
      })
    } catch {
      toast.error('Snapshots are unavailable for this stream.')
    }
  }
  function reconnect() {
    set('Reconnecting')
    if (!online && simulated && admin) {
      void save({ op: 'camera', value: { ...c, state: 'Online' } }, 'Camera reconnected').then((ok) =>
        set(ok ? 'Loading' : 'Failed'),
      )
    } else attempt(retry + 1)
  }
  return (
    <div
      className="feed"
      data-selected={selected}
      ref={ref}
      aria-label={c.name + ' · ' + (online ? (state === 'Ready' ? 'Online' : state) : c.state)}
    >
      <div className="feed-title">
        <Link title={c.name} to={'/dashboard/live?camera=' + encodeURIComponent(c.id)}>
          {c.id} · {c.name}
        </Link>
        {critical && (
          <Link
            className="feed-critical"
            to={'/dashboard/incidents?id=' + encodeURIComponent(critical.id)}
            aria-label={'Review critical incident ' + critical.id}
          >
            Critical
          </Link>
        )}
        <span data-state={online ? state : c.state}>
          <i />
          {online ? (state === 'Ready' ? 'Online' : state) : c.state}
        </span>
      </div>
      {online &&
        (simulated && !clip ? (
          <img
            key={retry}
            alt={c.name}
            src={frame(c)}
            onLoad={() => set('Ready')}
            onError={() => set('Failed')}
          />
        ) : (
          <video
            key={retry}
            muted
            loop
            autoPlay
            playsInline
            crossOrigin="use-credentials"
            src={clip ? '/images/crossing.webm' : c.stream}
            onPlaying={() => set('Ready')}
            onCanPlay={() => set('Ready')}
            onTimeUpdate={(e) => {
              if (e.currentTarget.readyState >= 2 && state === 'Loading') set('Ready')
            }}
            onWaiting={() => set('Loading')}
            onError={() => set('Failed')}
          />
        ))}
      {online && state === 'Ready' && overlays && (
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-label="Active perimeters">
          {data.zones
            .filter((z) => z.camera === c.id && z.enabled)
            .map((z) => (
              <polygon
                key={z.id}
                points={z.points.map(([x, y]) => x * 100 + ',' + y * 100).join(' ')}
              />
            ))}
        </svg>
      )}
      {clip && overlays && online && state === 'Ready' && <Track player={ref.current} />}
      {(!online || state !== 'Ready' || (!simulated && !c.stream)) && (
        <div className="feed-state">
          <VideoOff size={22} />
          {!online ? c.state : !simulated && !c.stream ? 'Stream unavailable' : state}
          {((!online && simulated && admin && c.state === 'Offline') ||
            (online && state === 'Failed')) && (
            <button className="link" onClick={reconnect}>
              <RefreshCw size={14} className="inline" /> Reconnect
            </button>
          )}
        </div>
      )}
      <div className="feed-foot">
        <time>
          {simulated && <span>SIM</span>}
          {format(time, true)}
        </time>
        <div>
          {online && state === 'Ready' && (
            <button title="Save snapshot" aria-label="Save snapshot" onClick={snapshot}>
              <Snapshot size={16} />
            </button>
          )}
          <button
            title="Fullscreen"
            aria-label="Fullscreen"
            onClick={() =>
              document.fullscreenElement
                ? document.exitFullscreen()
                : ref.current?.requestFullscreen
                  ? ref.current.requestFullscreen().catch(() => toast.error('Fullscreen unavailable'))
                  : toast.error('Fullscreen unavailable')
            }
          >
            <Maximize2 size={16} />
          </button>
        </div>
      </div>
    </div>
  )
}
function Track({ player }: { player: HTMLDivElement | null }) {
  const [pos, move] = useState(0)
  useEffect(() => {
    const timer = setInterval(() => move(player?.querySelector('video')?.currentTime || 0), 80)
    return () => clearInterval(timer)
  }, [player])
  return (
    <div className="track-box" style={{ left: 16 + pos * 7 + '%' }}>
      04 · 96%
    </div>
  )
}
