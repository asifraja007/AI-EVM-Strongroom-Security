import { afterEach, expect, test, vi } from 'vitest'
import { read } from '../src/services/api'
import { seed } from '../src/mocks/seed'

afterEach(() => {
  vi.unstubAllGlobals()
})

test('publishes complete history and reuses it only at the same version', async () => {
  const data = seed()
  const snapshot = { ...data, incidents: [], evidence: [], historyVersion: 'v1' }
  const first = data.incidents[0]
  const fetcher = vi.fn()
  vi.stubGlobal('fetch', fetcher)
  for (const body of [
    snapshot,
    { incidents: [first], evidence: [], more: true },
    { incidents: data.incidents.slice(1), evidence: data.evidence, more: false },
    { ...snapshot, sync: 55 },
    { ...snapshot, historyVersion: 'v2' },
  ])
    fetcher.mockResolvedValueOnce(Response.json(body))
  const initial = await read()
  expect(initial.incidents).toEqual(data.incidents)
  expect(initial.evidence).toEqual(data.evidence)
  expect(fetcher.mock.calls[2][0]).toContain('before=' + first.time + '&after_id=' + first.id)
  const refresh = await read(initial)
  expect(refresh.sync).toBe(55)
  expect(refresh.incidents).toBe(initial.incidents)
  expect(fetcher).toHaveBeenCalledTimes(4)
  fetcher.mockResolvedValueOnce(new Response(null, { status: 503 }))
  await expect(read(refresh)).rejects.toMatchObject({ status: 503 })
  expect(refresh.incidents).toEqual(data.incidents)
})
