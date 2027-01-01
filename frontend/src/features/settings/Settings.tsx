import { useT } from '../../config/language'
import { Policy } from './Policy'
import { request } from '../../services/api/http'
import { toast } from 'sonner'
import { usePrefs, format } from '../../store/preferences'
import { useWorkspace } from '../../hooks/workspace'
import { Select } from '../../components/ui/Controls'
export default function Settings() {
  const t = useT()

  const p = usePrefs(),
    { session, logout } = useWorkspace()
  async function permission() {
    try {
      if (
        !p.desktop &&
        (!('Notification' in window) || (await Notification.requestPermission()) !== 'granted')
      )
        throw Error()
      p.set({ desktop: !p.desktop })
    } catch {
      toast.error(t('Browser notification permission unavailable.'))
    }
  }
  return (
    <div className="stack">
      <h1>{t('Settings')}</h1>
      <div className="columns">
        <section className="panel stack">
          <h2>{t('Profile and display')}</h2>
          <p>
            {session.user.name} · {t(session.user.role)}
            <br />
            {session.user.email}
          </p>
          <label className="field">
            {t('Local display name')}
            <input
              value={p.alias}
              maxLength={50}
              placeholder={session.user.name}
              onChange={(e) => p.set({ alias: e.target.value })}
            />
          </label>
          <label className="field">
            {t('Time zone')}
            <Select
              label="Time zone"
              value={p.timezone}
              set={(timezone) => p.set({ timezone })}
              items={[...new Set(['Asia/Kolkata', 'UTC', ...Intl.supportedValuesOf('timeZone')])]}
            />
          </label>
          <label>
            <input
              type="checkbox"
              checked={p.compact}
              onChange={() => p.set({ compact: !p.compact })}
            />
            {t('Compact tables')}
          </label>
          <label>
            <input type="checkbox" checked={p.motion} onChange={() => p.set({ motion: !p.motion })} />
            {t('Reduce motion')}
          </label>
          <small>{t('Preferences save automatically on this device.')}</small>
        </section>
        <div className="stack">
          <section className="panel stack">
            <h2>{t('Notifications')}</h2>
            <label>
              <input type="checkbox" checked={p.sound} onChange={() => p.set({ sound: !p.sound })} />
              {t('Audible alerts')}
            </label>
            <label>
              <input type="checkbox" checked={p.desktop} onChange={permission} />
              {t('Browser notifications')}
            </label>
          </section>
          <section className="panel stack">
            <h2>{t('Current session')}</h2>
            {!session.demo && (
              <button
                className="btn"
                onClick={async () => {
                  try {
                    await request('auth/revoke-others', 'POST')
                    toast.success(t('Other sessions revoked'))
                  } catch {
                    toast.error(t('Session update failed'))
                  }
                }}
              >
                {t('Sign out other sessions')}
              </button>
            )}
            <p>
              {t('Expires')} {format(session.expires)}
            </p>
            <button
              className="btn"
              onClick={() => {
                if (confirm(t('End this session?'))) logout()
              }}
            >
              {t('Sign out')}
            </button>
          </section>
          {!session.demo && session.user.role === 'Administrator' && <Policy />}
        </div>
      </div>
    </div>
  )
}
