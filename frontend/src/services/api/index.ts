import type { Action, Data } from '../../types/domain'
import { request } from './http'
import * as demo from '../adapters/demo'
type HistoryPage = Pick<Data, 'incidents' | 'evidence'> & { more: boolean }

export async function read(previous?: Data, signal?: AbortSignal): Promise<Data> {
  const data = await request<Data>('dashboard/overview?paged=true', 'GET', undefined, false, signal)
  // Older services return a complete snapshot without a version.
  if (!data.historyVersion) return data
  if (previous?.historyVersion === data.historyVersion)
    return { ...data, incidents: previous.incidents, evidence: previous.evidence }

  let cursor = ''
  for (;;) {
    const page = await request<HistoryPage>(
      'dashboard/history' + cursor,
      'GET',
      undefined,
      false,
      signal,
    )
    data.incidents.push(...page.incidents)
    data.evidence.push(...page.evidence)
    if (!page.more) break
    const last = page.incidents.at(-1)
    if (!last) throw Error('Invalid incident page')
    const next = '?' + new URLSearchParams({ before: String(last.time), after_id: last.id })
    if (next === cursor) throw Error('Invalid incident cursor')
    cursor = next
  }
  return data
}
async function write(action: Action): Promise<Data> {
  if (action.op === 'simulate' || action.op === 'access') throw Error('Demo action unavailable.')
  if (action.op === 'delete') await request('zones/' + encodeURIComponent(action.value), 'DELETE')
  else {
    const collection = action.op === 'camera' ? 'cameras' : action.op + 's'
    const id = action.value.id
    const create = action.op !== 'incident' && action.create
    const body =
      action.op === 'incident'
        ? {
            status: action.value.status,
            assignee: action.value.assignee,
            note: action.note,
            version: action.value.version ?? action.value.history.length,
          }
        : { ...action.value, stream: undefined }
    await request(
      collection + (create ? '' : '/' + encodeURIComponent(id)),
      create ? 'POST' : 'PATCH',
      body,
    )
  }
  return read()
}
export const adapter = (simulated: boolean) => (simulated ? demo : { read, write })
export function scope(all: Data, site: string) {
  if (site === 'All sites') return all
  const cameras = all.cameras.filter((c) => c.site === site)
  const matches = ({ camera }: { camera: string }) => cameras.some((c) => c.id === camera)
  return {
    ...all,
    cameras,
    audit: all.audit.filter((h) => !h.site || h.site === site),
    zones: all.zones.filter(matches),
    evidence: all.evidence.filter(matches),
    incidents: all.incidents.filter(matches),
    availability: all.availability.filter(matches),
  }
}
