import { expect, test } from 'vitest'
import { parseLayout } from '../src/features/monitoring/layout'

test('only restores normalized placements from the matching diagram and camera set', () => {
  const point = { x: 0.2, y: 1, angle: 90 }
  const json = (value: unknown) =>
    JSON.stringify({ version: 1, diagram: 'example', positions: { camera: value } })
  const load = (value: unknown) => parseLayout(json(value), 'example', ['camera'])
  expect(load(point)).toEqual({ camera: point })
  expect(() => parseLayout(json(point), 'other', ['camera'])).toThrow()
  expect(() => parseLayout(json(point), 'example', ['other'])).toThrow()
  for (const invalid of [{ x: 2 }, { y: null }, { x: '0.5' }, { angle: 360 }, { angle: 0.5 }])
    expect(() => load({ ...point, ...invalid })).toThrow()
})
