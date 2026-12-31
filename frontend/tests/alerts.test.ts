import { it, expect, vi } from 'vitest'
import { AlertSocket } from '../src/services/websocket/alerts'
it('suppresses duplicate frames, reconnects with backoff, resyncs and cancels retries', () => {
  vi.useFakeTimers()
  const sockets: FakeSocket[] = []
  class FakeSocket {
    onopen!: () => void
    onmessage!: (e: { data: string }) => void
    onclose!: () => void
    constructor() {
      sockets.push(this)
    }
    close() {
      this.onclose()
    }
  }
  vi.stubGlobal('WebSocket', FakeSocket)
  const receive = vi.fn(),
    sync = vi.fn(),
    status = vi.fn()
  try {
    const socket = new AlertSocket('ws://localhost', status, receive, sync)
    socket.connect()
    sockets.at(-1)!.onopen()
    const data = JSON.stringify({ eventId: 'evt', id: 'INC-1000', severity: 'Critical' })
    sockets.at(-1)!.onmessage({ data })
    sockets.at(-1)!.onmessage({ data })
    sockets.at(-1)!.onmessage({ data: 'bad frame' })
    expect(receive).toHaveBeenCalledTimes(1)
    const first = sockets.at(-1)!
    first.close()
    vi.advanceTimersByTime(999)
    expect(sockets.at(-1)!).toBe(first)
    vi.advanceTimersByTime(1)
    const second = sockets.at(-1)!
    expect(second).not.toBe(first)
    second.close()
    vi.advanceTimersByTime(1999)
    expect(sockets.at(-1)!).toBe(second)
    vi.advanceTimersByTime(1)
    sockets.at(-1)!.onopen()
    expect(sync).toHaveBeenCalledTimes(3)
    socket.close()
    expect(vi.getTimerCount()).toBe(0)
  } finally {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  }
})
