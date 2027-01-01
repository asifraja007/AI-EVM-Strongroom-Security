import { useT } from '../../config/language'
import { useState } from 'react'
import { dateKey } from '../../store/preferences'
import { Select } from '../../components/ui/Controls'
import { shift } from './stats'
export function usePeriod() {
  const t = useT()
  const today = dateKey(Date.now())
  const [range, select] = useState('Last 7 days'),
    [start, set] = useState(shift(today, -6)),
    [end, until] = useState(today)
  const custom = range === 'Custom'
  const from = custom
      ? start
      : shift(
          today,
          range === 'Today' ? 0 : range === 'Yesterday' ? -1 : range === 'Last 7 days' ? -6 : -29,
        ),
    to = custom ? end : range === 'Yesterday' ? shift(today, -1) : today
  const invalid = !from || !to || from > to || to > today
  const control = (
    <div className="row no-print">
      <Select
        label="Date range"
        value={range}
        set={select}
        items={['Today', 'Yesterday', 'Last 7 days', 'Last 30 days', 'Custom']}
      />
      {custom && (
        <>
          <input
            type="date"
            aria-label={t('Start date')}
            max={end}
            value={start}
            onChange={(e) => set(e.target.value)}
          />
          <input
            type="date"
            aria-label={t('End date')}
            min={start}
            max={today}
            value={end}
            onChange={(e) => until(e.target.value)}
          />
        </>
      )}
      {invalid && <span role="alert">{t('Select a valid date range through today.')}</span>}
    </div>
  )
  return { from, to, control, invalid }
}
