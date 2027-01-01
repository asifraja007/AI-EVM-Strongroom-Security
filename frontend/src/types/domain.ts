export const roles = ['Administrator', 'Security Officer', 'Auditor'] as const
export type Role = (typeof roles)[number]
export const severities = ['Low', 'Medium', 'High', 'Critical'] as const
export type Severity = (typeof severities)[number]
export const statuses = ['New', 'Acknowledged', 'Investigating', 'Resolved', 'False Positive'] as const
export type Status = (typeof statuses)[number]
export interface User {
  id: string
  name: string
  email: string
  site?: string
  role: Role
  enabled: boolean
}
export interface Session {
  user: User
  demo: boolean
  expires: number
}
export interface Camera {
  id: string
  name: string
  site: string
  area: string
  state:
    | 'Online'
    | 'Offline'
    | 'Maintenance'
    | 'Connecting'
    | 'Reconnecting'
    | 'Degraded'
    | 'Frozen stream'
    | 'Stream unavailable'
  source?: string
  enabled?: boolean
  location?: string
  test?: boolean
  lastFrame?: number
  resolution?: string
  fps?: number
  inferenceMs?: number
  warning?: string
  transport?: 'frames'
  image?: number
  stream?: string
}
export type Point = [number, number]
export interface Zone {
  id: string
  name: string
  camera: string
  severity: Severity
  enabled: boolean
  kind?: 'Polygon' | 'Line'
  direction?: 'Both' | 'Entry' | 'Exit'
  tolerance?: number
  dwell?: number
  start?: string
  end?: string
  revision?: number
  points: Point[]
}
export interface Entry {
  site?: string
  time: number
  actor: string
  text: string
}
export interface Incident {
  version?: number
  id: string
  camera: string
  zone: string
  site?: string
  cameraName?: string
  zoneId?: string
  revision?: number
  classification?: string
  score?: number
  track?: string
  test?: boolean
  time: number
  severity: Severity
  status: Status
  assignee?: string
  history: Entry[]
  ack?: number
  resolved?: number
}
export interface Evidence {
  id: string
  incident: string
  time: number
  camera: string
  type: 'Image' | 'Video'
  integrity?: string
}
export interface Health {
  backend: boolean | null
  engine: boolean | null
  storage?: number
  pending?: number
  warning?: string
  cpu?: number
  memory?: number
  heartbeat?: number
  lastEvent?: number
  database?: boolean
  lastSync?: number
}
export interface Data {
  historyVersion?: string
  cameras: Camera[]
  users: User[]
  zones: Zone[]
  incidents: Incident[]
  evidence: Evidence[]
  audit: Entry[]
  sync: number
  health: Health
  availability: { camera: string; time: number; online: boolean }[]
}
export type Action =
  | { op: 'camera'; create?: boolean; value: Camera }
  | { op: 'user'; create?: boolean; value: User }
  | { op: 'zone'; create?: boolean; value: Zone }
  | { op: 'delete'; value: string }
  | { op: 'incident'; value: Incident; note: string }
  | { op: 'simulate'; value: string }
  | { op: 'access'; value: string; download: boolean }
export const isOpen = (i: Incident) => i.status !== 'False Positive' && i.status !== 'Resolved'
