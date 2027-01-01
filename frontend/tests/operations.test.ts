import { expect, it } from 'vitest'
import { dayStart, windowData, metrics } from '../src/features/analytics/stats'
import { freshness } from '../src/features/monitoring/Frames'
import { testPath, validBoundary } from '../src/features/zones/polygon'
import { seed } from '../src/mocks/seed'
it('ages a frozen observation without changing the received timestamp', () => {
  const fixed = { time: 1700000000000, received: 42, age: 1500, state: 'Online', tracks: [] }
  const label = freshness(fixed, 42)
  expect(freshness(fixed, 9042)).toEqual('Stale · ' + label.replace('1s', '10s'))
  expect(freshness(undefined, 123)).toContain('unavailable')
})
it('uses operator midnight on short days and excludes malformed dates', () => {
  expect(dayStart('2026-03-09', 'America/New_York') - dayStart('2026-03-08', 'America/New_York')).toBe(
    23 * 3600000,
  )
  const data = seed()
  data.incidents = [{ ...data.incidents[0], time: NaN, ack: Infinity }]
  expect(windowData(data, '2026-01-01', '2028-01-01').incidents).toEqual([])
  expect(metrics(data.incidents)[1]).toBe('Unavailable')
})
it('validates finite line segments and direction in normalized coordinates', () => {
  expect(
    validBoundary(
      [
        [0.1, 0],
        [0.1, 0],
      ],
      'Line',
    ),
  ).toBe(false)
  expect(
    validBoundary(
      [
        [0.1, 0],
        [0.1, 1],
      ],
      'Line',
    ),
  ).toBe(true)
  expect(
    testPath(
      [
        [0.5, 0],
        [0.5, 1],
      ],
      [
        [0, 0.5],
        [1, 0.5],
      ],
      'Line',
    ),
  ).toBe('Exit')
  expect(
    testPath(
      [
        [0.5, 0],
        [0.5, 0.4],
      ],
      [
        [0, 0.5],
        [1, 0.5],
      ],
      'Line',
    ),
  ).toBe('No crossing')
})
