import { z } from 'zod'
export const eventSchema = z.object({
  eventId: z.string(),
  id: z.string().regex(/^[\w-]+$/),
  severity: z.enum(['Low', 'Medium', 'High', 'Critical']),
})
export type Alert = z.infer<typeof eventSchema>
export class AlertSocket {
  private socket?: WebSocket
  private timer?: number
  private tries = 0
  private stopped = false
  private cursor = ''
  private seen = new Set<string>()
  constructor(
    private url: string,
    private status: (s: string) => void,
    private receive: (a: Alert) => void,
    private sync: () => void,
  ) {}
  connect() {
    if (this.stopped) return
    this.status(this.tries ? 'Reconnecting' : 'Connecting')
    try {
      const socket = (this.socket = new WebSocket(
        this.cursor
          ? this.url + (this.url.includes('?') ? '&' : '?') + 'after=' + encodeURIComponent(this.cursor)
          : this.url,
      ))
      socket.onopen = () => {
        this.tries = 0
        this.status('Connected')
        this.sync()
      }
      socket.onmessage = (e) => {
        try {
          const a = eventSchema.parse(JSON.parse(e.data))
          if (this.seen.has(a.eventId)) return
          this.cursor = a.eventId
          this.seen.add(a.eventId)
          if (this.seen.size > 1000) this.seen.delete(this.seen.values().next().value!)
          this.receive(a)
          this.sync()
        } catch {
          /* Ignore malformed frames. */
        }
      }
      socket.onclose = () => this.retry()
    } catch {
      this.retry()
    }
  }
  private retry() {
    if (this.stopped) return
    this.status('Disconnected')
    this.timer = window.setTimeout(() => this.connect(), Math.min(30000, 1000 * 2 ** this.tries++))
  }
  close() {
    this.stopped = true
    clearTimeout(this.timer)
    this.socket?.close()
  }
}
