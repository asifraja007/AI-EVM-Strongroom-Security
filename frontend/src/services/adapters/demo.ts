import { seed, media } from '../../mocks/seed'
import type { Action, Data, Incident } from '../../types/domain'
import { current } from './session'
const key = 'sentinel-data'
export async function read(): Promise<Data> {
  const stored = sessionStorage.getItem(key)
  if (stored) return JSON.parse(stored)
  const data = seed()
  sessionStorage.setItem(key, JSON.stringify(data))
  return data
}
function upsert<T extends { id: string }>(items: T[], value: T) {
  const n = items.findIndex((x) => x.id === value.id)
  if (n === -1) items.push(value)
  else items[n] = value
}
export async function write(action: Action) {
  const session = await current()
  if (!session.demo || session.expires <= Date.now()) throw Error('Demo expired')
  const { name: actor, role } = session.user
  if (
    (role !== 'Administrator' &&
      (['user', 'camera'].includes(action.op) || (action.op === 'access' && action.download))) ||
    (role === 'Auditor' && action.op !== 'access')
  )
    throw Error('Action unavailable for this role.')
  const d = await read(),
    time = Date.now()
  let text = ''
  switch (action.op) {
    case 'access':
      text = (action.download ? 'Downloaded ' : 'Previewed ') + action.value
      break
    case 'simulate': {
      const z = d.zones.find((z) => z.id === action.value && z.enabled)
      if (!z || !d.cameras.some((c) => c.id === z.camera && c.state === 'Online'))
        throw Error('No active perimeter')
      const id = 'INC-' + (Number(d.incidents[0]?.id.slice(4) || 1000) + 1)
      const i: Incident = {
        id,
        time,
        zone: z.name,
        severity: z.severity,
        camera: z.camera,
        status: 'New',
        history: [{ actor: 'Detection engine', text: 'Perimeter crossing', time }],
      }
      d.incidents.unshift(i)
      d.evidence.unshift(...media(i, d.cameras))
      text = 'Simulated crossing · ' + id
      window.dispatchEvent(
        new CustomEvent('simulated-incident', { detail: { eventId: id, id, severity: i.severity } }),
      )
      break
    }
    case 'incident': {
      text = action.value.id + ' · ' + action.note
      const previous = d.incidents.find((i) => i.id === action.value.id)
      if (!previous || previous.history.length !== action.value.history.length)
        throw Error('Incident changed. Reopen and try again.')
      upsert(d.incidents, {
        ...action.value,
        history: [...previous.history, { time, actor, text: action.note }],
      })
      break
    }
    case 'user':
      upsert(d.users, action.value)
      text = 'Updated user ' + action.value.id
      break
    case 'zone':
      upsert(d.zones, action.value)
      text = 'Saved zone ' + action.value.name
      break
    case 'delete':
      d.zones = d.zones.filter((z) => z.id !== action.value)
      text = 'Deleted zone ' + action.value
      break
    case 'camera': {
      const previous = d.cameras.find((c) => c.id === action.value.id)
      if (previous?.state !== action.value.state)
        d.availability.push({ time, camera: action.value.id, online: action.value.state === 'Online' })
      upsert(d.cameras, action.value)
      text = action.value.id + ' · ' + action.value.state
      break
    }
  }
  d.audit.unshift({ time, actor, text })
  d.sync = time
  sessionStorage.setItem(key, JSON.stringify(d))
  return d
}
