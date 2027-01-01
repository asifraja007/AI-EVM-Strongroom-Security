import { useT } from '../../config/language'
import { useEffect, useRef, useState } from 'react'
import { base } from '../../services/api/http'
import { format } from '../../store/preferences'
import type { Camera } from '../../types/domain'
type Track = { id: string; score: number; box: [number, number, number, number] }
type Metadata = {
  time: number
  age: number
  received: number
  tracks: Track[]
  state: string
  test?: boolean
}
export function freshness(frame: Metadata | undefined, now: number) {
  if (!frame) return 'Timestamp unavailable'
  const age = Math.floor((frame.age + Math.max(0, now - frame.received)) / 1000)
  return (age >= 5 ? 'Stale · ' : '') + 'RX ' + format(frame.time, true) + ' · ' + age + 's'
}
// Bind the displayed receipt time and detections to the actual decoded response.
// Use monotonic time for elapsed age only. The client cannot supply capture time.
export function Frames({
  camera,
  full = false,
  overlays = false,
  ready,
}: {
  camera: Camera
  full?: boolean
  overlays?: boolean
  ready?: (ok: boolean, state?: string) => void
}) {
  const t = useT()

  const canvas = useRef<HTMLCanvasElement>(null)
  const [frame, show] = useState<Metadata>(),
    [now, tick] = useState(performance.now()),
    [problem, warn] = useState(''),
    [retry, restart] = useState(0)
  useEffect(() => {
    const abort = new AbortController()
    let timer = 0,
      failures = 0
    const clock = setInterval(() => tick(performance.now()), 1000)
    async function poll() {
      if (abort.signal.aborted) return
      if (!document.hidden) {
        try {
          const res = await fetch(base + camera.stream + (full ? '' : '?preview=true'), {
            credentials: 'include',
            cache: 'no-store',
            signal: AbortSignal.any([abort.signal, AbortSignal.timeout(6000)]),
          })
          if (!res.ok) throw Error()
          const metadata = JSON.parse(res.headers.get('X-Frame') || 'null') as Metadata
          if (!metadata?.time) throw Error()
          metadata.received = performance.now()
          const bitmap = await createImageBitmap(await res.blob())
          try {
            const el = canvas.current
            if (abort.signal.aborted || !el) return
            if (el.width !== bitmap.width || el.height !== bitmap.height) {
              if (el.parentElement)
                el.parentElement.style.aspectRatio = bitmap.width + '/' + bitmap.height
              el.width = bitmap.width
              el.height = bitmap.height
            }
            el.getContext('2d')!.drawImage(bitmap, 0, 0)
            show(metadata)
            ready?.(true, metadata.state)
            warn('')
            failures = 0
          } finally {
            bitmap.close()
          }
        } catch {
          if (abort.signal.aborted) return
          ready?.(false)
          if (++failures >= 6) {
            warn('Stream unavailable')
            return
          }
          warn('Reconnecting')
        }
      }
      timer = window.setTimeout(poll, failures ? Math.min(8000, 500 * 2 ** failures) : full ? 180 : 600)
    }
    void poll()
    return () => {
      abort.abort()
      clearTimeout(timer)
      clearInterval(clock)
    }
  }, [camera.stream, full, ready, retry])
  const label = freshness(frame, now)
  return (
    <>
      <canvas ref={canvas} aria-label={camera.name} />
      {overlays &&
        frame?.tracks.map(({ id, score, box: [x, y, w, h] }) => (
          <span
            className="track-box"
            key={id}
            style={{
              left: x * 100 + '%',
              top: y * 100 + '%',
              width: w * 100 + '%',
              height: h * 100 + '%',
            }}
          >
            {id} · {score.toFixed(2)}
          </span>
        ))}
      <small
        className="frame-age"
        data-stale={label.startsWith('Stale') || !!problem}
        title={t('Server receive time · Source timestamp unavailable')}
      >
        {camera.test || frame?.test ? t('TEST') + ' · ' : ''}
        {t(label).replace(/^Stale · /, t('Stale') + ' · ')}
        {frame?.state && frame.state !== 'Online' ? ' · ' + t(frame.state) : ''}
      </small>
      {problem && (
        <span className="rx-error">
          {t(problem)}{' '}
          {problem === 'Stream unavailable' && (
            <button className="link" onClick={() => restart(retry + 1)}>
              {t('Retry')}
            </button>
          )}
        </span>
      )}
    </>
  )
}
