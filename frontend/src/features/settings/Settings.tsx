import { toast } from 'sonner'
import { usePrefs, format } from '../../store/preferences'
import { useWorkspace } from '../../hooks/workspace'
import { Select } from '../../components/ui/Controls'
export default function Settings() {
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
      toast.error('Browser notification permission unavailable.')
    }
  }
  return (
    <div className="stack">
      <h1>Settings</h1>
      <div className="columns">
        <section className="panel stack">
          <h2>Profile and display</h2>
          <p>
            {session.user.name} · {session.user.role}
            <br />
            {session.user.email}
          </p>
          <label className="field">
            Local display name
            <input
              value={p.alias}
              maxLength={50}
              placeholder={session.user.name}
              onChange={(e) => p.set({ alias: e.target.value })}
            />
          </label>
          <label className="field">
            Time zone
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
            Compact tables
          </label>
          <label>
            <input type="checkbox" checked={p.motion} onChange={() => p.set({ motion: !p.motion })} />
            Reduce motion
          </label>
          <small>Preferences save automatically on this device.</small>
        </section>
        <div className="stack">
          <section className="panel stack">
            <h2>Notifications</h2>
            <label>
              <input type="checkbox" checked={p.sound} onChange={() => p.set({ sound: !p.sound })} />
              Audible alerts
            </label>
            <label>
              <input type="checkbox" checked={p.desktop} onChange={permission} />
              Browser notifications
            </label>
          </section>
          <section className="panel stack">
            <h2>Current session</h2>
            <p>Expires {format(session.expires)}</p>
            <button
              className="btn"
              onClick={() => {
                if (confirm('End this session?')) logout()
              }}
            >
              Sign out
            </button>
          </section>
        </div>
      </div>
    </div>
  )
}
