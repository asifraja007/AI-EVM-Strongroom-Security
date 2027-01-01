import { useT } from '../../config/language'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Camera as Snapshot, Maximize2, VideoOff, RefreshCw } from 'lucide-react'
import { toast } from 'sonner'
import { Link } from 'react-router-dom'
import { Frames } from './Frames'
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
  const t = useT()

  const { session, data, save, admin } = useWorkspace()
  const ref = useRef<HTMLDivElement>(null)
  const [state, set] = useState<'Loading' | 'Ready' | 'Reconnecting' | 'Failed'>('Loading'),
    [retry, attempt] = useState(0)
  const gateway = !!c.stream && c.transport === 'frames' && !session.demo
  const online = c.state === 'Online' || gateway
  const [fullscreen, expand] = useState(false)
  useEffect(() => {
    const update = () => expand(document.fullscreenElement === ref.current)
    document.addEventListener('fullscreenchange', update)
    return () => document.removeEventListener('fullscreenchange', update)
  }, [])
  const [received, report] = useState('')
  const ready = useCallback((ok: boolean, health?: string) => {
    set(ok ? 'Ready' : 'Failed')
    report(health || '')
  }, [])
  const display = online
    ? state === 'Ready'
      ? gateway && received
        ? received
        : c.state
      : state
    : c.state
  const critical = data.incidents.find(
    (incident) => incident.camera === c.id && incident.severity === 'Critical' && isOpen(incident),
  )
  const simulated = session.demo,
    clip = simulated && c.image === 0
  function snapshot() {
    const src = ref.current?.querySelector('img,video,canvas') as
      HTMLCanvasElement | HTMLImageElement | HTMLVideoElement
    if (!src) return
    const canvas = document.createElement('canvas')
    canvas.width =
      src instanceof HTMLVideoElement
        ? src.videoWidth
        : src instanceof HTMLImageElement
          ? src.naturalWidth
          : src.width
    canvas.height =
      src instanceof HTMLVideoElement
        ? src.videoHeight
        : src instanceof HTMLImageElement
          ? src.naturalHeight
          : src.height
    try {
      canvas.getContext('2d')!.drawImage(src, 0, 0, canvas.width, canvas.height)
      canvas.toBlob((b) => {
        if (b) {
          download(b, c.id + '-' + Date.now() + '.png')
          toast.success(t('Snapshot saved locally'))
        }
      })
    } catch {
      toast.error(t('Snapshots are unavailable for this stream.'))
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
      style={gateway && c.resolution ? { aspectRatio: c.resolution.replace('x', ' / ') } : undefined}
      data-selected={selected}
      ref={ref}
      aria-label={c.name + ' · ' + t(display)}
    >
      <div className="feed-title">
        <Link title={c.name} to={'/dashboard/live?camera=' + encodeURIComponent(c.id)}>
          {c.id} · {c.name}
        </Link>
        {critical && (
          <Link
            className="feed-critical"
            to={'/dashboard/incidents?id=' + encodeURIComponent(critical.id)}
            aria-label={t('Review') + ' ' + t('Critical incident').toLowerCase() + ' ' + critical.id}
          >
            {t('Critical')}
          </Link>
        )}
        <span data-state={display === 'Online' ? 'Ready' : display}>
          <i />
          {t(display)}
        </span>
      </div>
      <div
        className="video-area"
        style={{ aspectRatio: c.resolution?.replace('x', ' / ') || '16 / 9' }}
      >
        {online &&
          (gateway ? (
            <Frames
              key={c.id}
              camera={c}
              ready={ready}
              full={selected || fullscreen}
              overlays={overlays}
            />
          ) : simulated && !clip ? (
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
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-label={t('Active perimeters')}>
            {data.zones
              .filter((z) => z.camera === c.id && z.enabled)
              .map((z) => {
                const Shape = z.kind === 'Line' ? 'polyline' : 'polygon'
                return (
                  <Shape
                    key={z.id}
                    points={z.points.map(([x, y]) => x * 100 + ',' + y * 100).join(' ')}
                  />
                )
              })}
          </svg>
        )}
        {clip && overlays && online && state === 'Ready' && <Track player={ref.current} />}
      </div>
      {(!online || (!gateway && state !== 'Ready') || (!simulated && !c.stream)) && (
        <div className="feed-state">
          <VideoOff size={22} />
          {t(!online ? c.state : !simulated && !c.stream ? 'Stream unavailable' : state)}
          {((!online && simulated && admin && c.state === 'Offline') ||
            (online && state === 'Failed')) && (
            <button className="link" onClick={reconnect}>
              <RefreshCw size={14} className="inline" /> {t('Reconnect')}
            </button>
          )}
        </div>
      )}
      <div className="feed-foot">
        <time>
          {simulated && <span>SIM</span>}
          {t(simulated ? (clip ? 'Staged clip' : 'Still') : !gateway ? 'Timestamp unavailable' : '')}
        </time>
        <div>
          {online && state === 'Ready' && (
            <button title={t('Save snapshot')} aria-label={t('Save snapshot')} onClick={snapshot}>
              <Snapshot size={16} />
            </button>
          )}
          <button
            title={t('Fullscreen')}
            aria-label={t('Fullscreen')}
            onClick={() =>
              document.fullscreenElement
                ? document.exitFullscreen()
                : ref.current?.requestFullscreen
                  ? ref.current
                      .requestFullscreen()
                      .catch(() => toast.error(t('Fullscreen unavailable')))
                  : toast.error(t('Fullscreen unavailable'))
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
