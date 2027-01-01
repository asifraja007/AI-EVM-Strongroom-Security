import { dateKey } from '../../store/preferences'
import type { Data, Incident } from '../../types/domain'
export function shift(date: string, n: number) {
  return new Date(Date.parse(date) + n * 86400000).toISOString().slice(0, 10)
}
export function windowData(data: Data, from: string, to: string) {
  const within = ({ time }: { time: number }) => {
    if (!Number.isFinite(new Date(time).getTime())) return false
    const d = dateKey(time)
    return d >= from && d <= to
  }
  return {
    ...data,
    incidents: data.incidents.filter(within),
    availability: data.availability.filter(within),
  }
}
export function percentage(a: number, b: number) {
  return b ? ((100 * a) / b).toFixed(1) + '%' : 'Unavailable'
}
type Milestone = 'ack' | 'resolved'
function meanMinutes(items: Incident[], field: Milestone) {
  let total = 0,
    count = 0
  for (const incident of items) {
    const end = incident[field]
    if (
      end !== undefined &&
      Number.isFinite(end) &&
      Number.isFinite(incident.time) &&
      end >= incident.time
    ) {
      total += end - incident.time
      count++
    }
  }
  return count ? (total / count / 60000).toFixed(1) : null
}

// Group by incident start date in the operator's timezone, even for cross-midnight reviews.
export function dailyDurations(items: Incident[], field: Milestone, timezone: string) {
  const dates = new Map<string, Incident[]>()
  for (const incident of items) {
    if (!Number.isFinite(new Date(incident.time).getTime())) continue
    const key = dateKey(incident.time, timezone)
    if (!dates.has(key)) dates.set(key, [])
    dates.get(key)!.push(incident)
  }
  return [...dates.keys()].sort().flatMap((name) => {
    const minutes = meanMinutes(dates.get(name)!, field)
    return minutes === null ? [] : [{ name, value: Number(minutes) }]
  })
}
export function metrics(items: Incident[]) {
  function mean(field: Milestone) {
    const minutes = meanMinutes(items, field)
    return minutes === null ? 'Unavailable' : minutes + ' min'
  }
  return [
    String(items.length),
    mean('ack'),
    mean('resolved'),
    percentage(items.filter((i) => i.status === 'False Positive').length, items.length),
  ]
}
export function csv(rows: (string | number)[][]) {
  return rows
    .map((row) =>
      row
        .map((cell) => {
          const s = String(cell)
          return '"' + (/^[\s]*[=+@-]/.test(s) ? "'" : '') + s.replaceAll('"', '""') + '"'
        })
        .join(','),
    )
    .join('\r\n')
}

// Find the first millisecond of an operator day, including DST transitions.
export function dayStart(day: string, timezone: string) {
  const formatter = new Intl.DateTimeFormat('sv-SE', { timeZone: timezone })
  let lo = Date.parse(day) - 86400000,
    hi = lo + 172800000
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2)
    if (formatter.format(mid) < day) lo = mid + 1
    else hi = mid
  }
  return lo
}
