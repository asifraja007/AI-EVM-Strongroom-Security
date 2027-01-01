import { useT } from '../../config/language'
import { useQuery } from '@tanstack/react-query'
import { toast } from 'sonner'
import { request } from '../../services/api/http'

type Rules = { retentionDays: number; escalateMinutes: number }
export function Policy() {
  const t = useT()

  const { data, error, refetch } = useQuery({
    queryKey: ['policy'],
    queryFn: () => request<Rules>('settings'),
  })
  if (error)
    return (
      <button className="btn" onClick={() => refetch()}>
        {t('Retry system policy')}
      </button>
    )
  if (!data) return <div className="skeleton" />
  return (
    <form
      className="panel stack"
      onSubmit={async (e) => {
        e.preventDefault()
        const body = new FormData(e.currentTarget)
        const retentionDays = Number(body.get('retention')),
          escalateMinutes = Number(body.get('escalate'))
        if (
          !confirm(
            t('Apply this policy across all sites? Retention removes media permanently after closure.'),
          )
        )
          return
        try {
          await request('settings', 'PATCH', { retentionDays, escalateMinutes })
          await refetch()
          toast.success(t('Policy saved'))
        } catch {
          toast.error(t('Unable to update policy'))
        }
      }}
    >
      <h2>{t('System policy')}</h2>
      <label className="field">
        {t('Escalate new incidents to Critical after minutes')}
        <input
          type="number"
          name="escalate"
          required
          min={0}
          max={1440}
          defaultValue={data.escalateMinutes}
        />
      </label>
      <label className="field">
        {t('Delete evidence media days after resolution')}
        <input
          type="number"
          name="retention"
          required
          min={0}
          max={3650}
          defaultValue={data.retentionDays}
        />
      </label>
      <small>
        {t(
          'Zero disables each rule. Changes also affect existing records. Only enable retention under an approved policy.',
        )}
      </small>
      <button className="btn">{t('Apply policy')}</button>
    </form>
  )
}
