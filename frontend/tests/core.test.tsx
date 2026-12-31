import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { valid, normalized } from '../src/features/zones/polygon'
import { seed } from '../src/mocks/seed'
import { metrics, shift, csv, dailyDurations } from '../src/features/analytics/stats'
import { Badge } from '../src/components/ui/Controls'
import { scope } from '../src/services/api'
import { eventSchema } from '../src/services/websocket/alerts'
describe('polygon editing', () => {
  it('clamps points to the rendered frame', () => expect(normalized(-1, 3)).toEqual([0, 1]))
  it('rejects self intersections and degenerate shapes', () => {
    expect(
      valid([
        [0, 0],
        [1, 1],
        [0, 0.7],
        [1, 0],
      ]),
    ).toBe(false)
    expect(
      valid([
        [0, 0],
        [0.5, 0.5],
        [1, 1],
      ]),
    ).toBe(false)
    expect(
      valid([
        [0, 0],
        [0, 1],
        [1, 1],
        [1, 0],
      ]),
    ).toBe(true)
  })
})
it('keeps scoped camera references consistent', () => {
  const d = scope(seed(), 'Annex')
  expect(d.cameras.length).toBe(3)
  expect(
    [...d.incidents, ...d.zones, ...d.evidence].every((i) => d.cameras.some((c) => c.id === i.camera)),
  ).toBe(true)
})
it('computes metrics only from recorded events', () => {
  expect(metrics([])).toEqual(['0', 'Unavailable', 'Unavailable', 'Unavailable'])
  expect(metrics(seed().incidents.slice(0, 2))).toEqual(['2', '2.0 min', 'Unavailable', '0.0%'])
  expect(shift('2024-03-01', -1)).toBe('2024-02-29')
})
it('quotes and neutralizes spreadsheet expressions', () =>
  expect(csv([['=1+2', 'a"b']])).toEqual('"\'=1+2","a""b"'))
it('rejects malformed alerts', () =>
  expect(eventSchema.safeParse({ severity: 'Unknown' }).success).toBe(false))
it('renders readable status text', () => {
  render(<Badge value="Offline" />)
  expect(screen.getByText('Offline')).toBeTruthy()
})

it('groups elapsed time by the local incident day and excludes missing or invalid milestones', () => {
  const time = Date.parse('2026-12-31T21:00:00Z')
  const incident = { ...seed().incidents[0], time, resolved: undefined }
  const items = [1, 3, -5].map((minutes) => ({ ...incident, ack: time + minutes * 60000 }))
  expect(dailyDurations(items, 'ack', 'Asia/Kolkata')).toEqual([{ name: '2027-01-01', value: 2 }])
  expect(dailyDurations(items, 'ack', 'UTC')).toEqual([{ name: '2026-12-31', value: 2 }])
  expect(dailyDurations(items, 'resolved', 'UTC')).toEqual([])
  expect(metrics(items)[1]).toBe('2.0 min')
})
