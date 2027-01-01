import type { Action, Data } from '../../types/domain'
import { request } from './http'
import * as demo from '../adapters/demo'
const read = () => request<Data>('dashboard/overview')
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
            version: action.value.history.length,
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
