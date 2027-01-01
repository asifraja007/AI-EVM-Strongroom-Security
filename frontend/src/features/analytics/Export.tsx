import { useT } from '../../config/language'
import { useState } from 'react'
import { toast } from 'sonner'
import { flushSync } from 'react-dom'
import { request } from '../../services/api/http'
import { useWorkspace } from '../../hooks/workspace'
import { usePrefs } from '../../store/preferences'
import { download } from '../monitoring/Player'
import { Select } from '../../components/ui/Controls'
import { dayStart, shift } from './stats'
import { brand } from '../../config/brand'
type Sheet = { metadata: string[]; rows: string[][] }
type Filter = { camera?: string; severity?: string; zone?: string; status?: string }
export function Export({
  from,
  to,
  incident,
  filter,
}: {
  from: string
  to: string
  incident?: string
  filter: Filter
}) {
  const t = useT()

  const { data, session } = useWorkspace()
  const [sheet, display] = useState<Sheet>(),
    [kind, choose] = useState('Incident'),
    [busy, wait] = useState(false)
  const { timezone, site } = usePrefs()
  const types = [
    'Incident',
    'Daily monitoring',
    'Weekly incidents',
    'Monthly security',
    'Camera health',
    'Perimeter activity',
    'Evidence inventory',
    'Officer activity',
    'Shift handover',
  ]
  if (session.user.role !== 'Security Officer') types.push('Audit log')
  async function generate(format: 'csv' | 'print') {
    if (
      ['Camera health', 'Audit log'].includes(kind) &&
      (filter.zone || filter.severity || filter.status || (kind === 'Audit log' && filter.camera))
    )
      return toast.error(t('Clear incident filters before exporting this report.'))
    wait(true)
    try {
      const body = {
        kind,
        format,
        site: data.cameras.some((c) => c.site === site) ? site : undefined,
        ...(incident
          ? { incident }
          : { ...filter, start: dayStart(from, timezone), end: dayStart(shift(to, 1), timezone) }),
      }
      if (format === 'csv') {
        download(
          await request<Blob>('reports', 'POST', body, true),
          'matkavach-' + (incident || from) + '.csv',
        )
        toast.success(t('Report exported'))
      } else {
        const result = await request<Sheet>('reports', 'POST', body)
        flushSync(() => display(result))
        window.print()
        display(undefined)
      }
    } catch {
      toast.error(t('Report generation failed. Check the service and retry.'))
    } finally {
      wait(false)
    }
  }
  return (
    <>
      {!incident && <Select label="Report type" value={kind} items={types} set={choose} />}
      <button className="btn" disabled={busy} onClick={() => generate('csv')}>
        {t('Export CSV')}
      </button>
      <button className="btn" disabled={busy} onClick={() => generate('print')}>
        {t('Print / Save PDF')}
      </button>
      {sheet && (
        <section className="generated-report">
          <img width="42" src={brand.symbol} alt="MATKAVACH" />
          <h1>{sheet.metadata.slice(0, 3).join(' · ')}</h1>
          <p>{sheet.metadata.slice(3).join(' · ')}</p>
          {sheet.rows.slice(1).map((row, i) => (
            <article key={i}>
              {row.map((v, n) => (
                <p key={n}>
                  <b>{sheet.rows[0][n]} · </b>
                  {v}
                </p>
              ))}
            </article>
          ))}
          {sheet.rows.length === 1 && <p>{t('No matching records.')}</p>}
        </section>
      )}
    </>
  )
}
