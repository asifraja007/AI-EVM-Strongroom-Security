import { useT } from '../../config/language'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { useReducedMotion } from 'motion/react'
import type { Data } from '../../types/domain'
import { dateKey, usePrefs } from '../../store/preferences'
import { severities } from '../../types/domain'
import { shift, dailyDurations } from '../../features/analytics/stats'
import { Empty } from '../ui/Controls'
function graph(labels: string[]) {
  const counts = new Map<string, number>()
  for (const label of labels) counts.set(label, (counts.get(label) ?? 0) + 1)
  return Array.from(counts, ([name, value]) => ({ name, value }))
}
const severityColors = {
  Low: 'var(--text-muted)',
  Medium: 'var(--silver)',
  High: 'var(--warning)',
  Critical: 'var(--danger)',
}
const tick = { fontSize: 11, fill: 'var(--text-secondary)', fontFamily: 'var(--mono)' }
function Chart({
  title,
  rows,
  area = false,
  unit = '',
  color = 'var(--primary)',
}: {
  title: string
  rows: { name: string; value: number; fill?: string }[]
  area?: boolean
  unit?: '' | '%' | ' min'
  color?: string
}) {
  const t = useT()
  const percent = unit === '%'
  const Graph = area ? AreaChart : BarChart
  const reduced = useReducedMotion(),
    motion = usePrefs((s) => s.motion)
  const common = {
    dataKey: 'value',
    name: percent ? 'Online samples' : unit ? title : 'Incidents',
    unit,
    isAnimationActive: !motion && !reduced,
    animationDuration: 400,
  }
  return (
    <section className="panel">
      <h2>{t(title)}</h2>
      {rows.length ? (
        <>
          <div style={{ height: 210, marginTop: 16 }}>
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <Graph
                data={rows}
                accessibilityLayer
                margin={{ top: 6, right: area ? 22 : 10, bottom: 4, left: 0 }}
              >
                <CartesianGrid vertical={false} stroke="var(--border)" />
                <XAxis
                  dataKey="name"
                  tick={tick}
                  tickLine={false}
                  minTickGap={12}
                  axisLine={{ stroke: 'var(--border-hover)' }}
                  tickFormatter={(name) => (/^\d{4}-\d{2}-\d{2}$/.test(name) ? name.slice(5) : name)}
                />
                <YAxis
                  tick={tick}
                  allowDecimals={unit === ' min'}
                  width={46}
                  domain={percent ? [0, 100] : [0, 'auto']}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    background: 'var(--surface-elevated)',
                    borderColor: 'var(--border-hover)',
                    borderRadius: 6,
                  }}
                  itemStyle={{ color: 'var(--text-primary)' }}
                  cursor={{ fill: 'var(--surface-hover)', stroke: 'var(--border-hover)' }}
                  isAnimationActive={false}
                />
                {area ? (
                  <Area
                    {...common}
                    type="monotone"
                    stroke={color}
                    strokeWidth={2}
                    fill={color}
                    fillOpacity={0.12}
                    dot={{ r: 3, fill: color }}
                  />
                ) : (
                  <Bar {...common} fill={color} maxBarSize={42} radius={[4, 4, 0, 0]} />
                )}
              </Graph>
            </ResponsiveContainer>
          </div>
          <details>
            <summary className="text-xs muted">{t('Chart data')}</summary>
            {rows.map((r) => (
              <div className="row between" key={r.name}>
                {r.name}
                <span>
                  {r.value}
                  {unit}
                </span>
              </div>
            ))}
          </details>
        </>
      ) : (
        <Empty>Unavailable for this period</Empty>
      )}
    </section>
  )
}
export default function Charts({ data, full = false }: { data: Data; full?: boolean }) {
  const { incidents: items, availability } = data
  const tz = usePrefs((s) => s.timezone)
  const days = graph(items.map((i) => dateKey(i.time, tz)).sort())
  const cameras = data.cameras.flatMap((c) => {
    const logs = availability.filter((s) => s.camera === c.id)
    return logs.length
      ? [{ name: c.id, value: Math.round((logs.filter((s) => s.online).length / logs.length) * 100) }]
      : []
  })
  return (
    <div className="columns">
      <Chart title="Incident trend · reporting days" rows={days} area />
      <Chart
        title="Camera availability · sampled uptime"
        rows={cameras}
        unit="%"
        color="var(--titanium)"
      />
      <Chart
        title="Alert severity"
        rows={
          items.length
            ? severities.map((name) => ({
                name,
                value: items.filter((i) => i.severity === name).length,
                fill: severityColors[name],
              }))
            : []
        }
      />
      <Chart title="Incidents by zone" rows={graph(items.map((i) => i.zone))} />
      {full && (
        <>
          <Chart
            title="Weekly incidents · Monday start"
            rows={graph(
              items
                .map((i) => {
                  const day = dateKey(i.time, tz)
                  return shift(day, -((new Date(day).getUTCDay() + 6) % 7))
                })
                .sort(),
            )}
          />
          <Chart
            title="Monthly incidents"
            rows={graph(items.map((i) => dateKey(i.time, tz).slice(0, 7)).sort())}
          />
          <Chart title="Mean response time" rows={dailyDurations(items, 'ack', tz)} unit=" min" area />
          <Chart
            title="Mean resolution time"
            rows={dailyDurations(items, 'resolved', tz)}
            unit=" min"
            area
            color="var(--titanium)"
          />
          <Chart
            title="Hourly activity"
            rows={graph(
              items
                .map((i) =>
                  new Date(i.time).toLocaleTimeString('en-GB', { hour: '2-digit', timeZone: tz }),
                )
                .sort(),
            )}
          />
        </>
      )}
    </div>
  )
}
