import {
  severities,
  roles,
  statuses,
  type Camera,
  type Data,
  type Incident,
  type Zone,
  type Evidence,
} from '../types/domain'
const minute = 60000
export function seed(now = Date.now()): Data {
  const cameras: Camera[] = [
    'Strongroom entrance',
    'East corridor',
    'Vehicle gate',
    'Secure storage',
    'Loading bay',
    'West corridor',
    'Outer perimeter',
    'Ballot storage',
    'Main gate',
  ].map((name, i) => ({
    name,
    id: 'CAM-0' + (i + 1),
    site: i < 6 ? 'Central depot' : 'Annex',
    state: i === 5 ? 'Offline' : i === 7 ? 'Maintenance' : 'Online',
    area: ['Vault', 'Hallway', 'Perimeter', 'Storage'][i % 4],
    image: i % 4,
  }))
  const zones: Zone[] = cameras.slice(0, 7).map((c, i) => ({
    id: 'Z-0' + (i + 1),
    name: [
      'Vault threshold',
      'East approach',
      'Gate line',
      'Storage aisle',
      'Bay entrance',
      'West approach',
      'Outer fence',
    ][i],
    camera: c.id,
    severity: severities[3 - (i % 4)],
    enabled: i !== 5,
    points: [
      [0.42, 0.4],
      [0.72, 0.4],
      [0.87, 0.83],
      [0.42, 0.83],
    ],
  }))
  const incidents: Incident[] = Array.from({ length: 54 }, (_, i) => {
    const zone = zones[i % zones.length],
      time = now - minute * (12 + Math.round(i ** 1.39 * 156)),
      status = i < 4 ? statuses[i] : i % 5 ? 'Resolved' : 'False Positive',
      ack = i ? time + ((i % 7) + 1) * minute : undefined,
      resolved = i >= 3 ? time + ((i % 21) + 12) * minute : undefined
    const history = [{ actor: 'Detection engine', time, text: 'Perimeter crossing' }]
    if (ack) history.push({ actor: 'Mira Sen', time: ack, text: 'Acknowledged' })
    if (i === 2) history.push({ actor: 'Mira Sen', time: time + 12 * minute, text: 'Investigating' })
    if (resolved) history.push({ actor: 'Mira Sen', time: resolved, text: status })
    return {
      id: 'INC-' + (1084 - i),
      time,
      zone: zone.name,
      assignee: i ? 'U-02' : undefined,
      status,
      camera: zone.camera,
      severity: zone.severity,
      ack,
      resolved,
      history,
    }
  })
  const availability = cameras.flatMap((c, i) =>
    Array.from({ length: 120 }, (_, n) => ({
      camera: c.id,
      time: now - n * 360 * minute,
      online: n === 0 ? c.state === 'Online' : (n + i * 13) % 31 !== 0 && !(i === 5 && n < 15),
    })),
  )
  return {
    cameras,
    zones,
    incidents,
    availability,
    evidence: incidents.flatMap((i) => media(i, cameras)),
    health: { backend: true, engine: true, pending: 0, storage: 48 },
    sync: now,
    users: roles.map((role, i) => ({
      id: 'U-0' + (i + 1),
      name: ['Asha Rao', 'Mira Sen', 'Dev Kumar'][i],
      email: ['asha', 'mira', 'dev'][i] + '@example.test',
      role,
      enabled: true,
    })),
    audit: incidents
      .flatMap((i) => i.history.map((h) => ({ ...h, text: i.id + ' · ' + h.text })))
      .sort((a, b) => b.time - a.time),
  }
}
export function media(i: Incident, cameras: Camera[]): Evidence[] {
  const entry = { incident: i.id, time: i.time, camera: i.camera }
  const files: Evidence[] = [{ ...entry, id: 'IMG-' + i.id, type: 'Image' }]
  if (cameras.find((c) => c.id === i.camera)?.image === 0)
    files.unshift({ ...entry, id: 'VID-' + i.id, type: 'Video' })
  return files
}
