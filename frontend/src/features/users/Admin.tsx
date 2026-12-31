import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { useWorkspace } from '../../hooks/workspace'
import { Badge, Empty, Modal, Select } from '../../components/ui/Controls'
import { roles, type Camera, type User } from '../../types/domain'
import { format } from '../../store/preferences'
import { request } from '../../services/api/http'
function Account({ user, close }: { user: User; close: () => void }) {
  const { data, save, busy } = useWorkspace()
  const [item, set] = useState(user)
  return (
    <Modal title={user.id ? 'Edit user' : 'Create user'} close={close}>
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault()
          if (
            !item.name.trim() ||
            data.users.some(
              (u) => u.id !== item.id && u.email.toLowerCase() === item.email.toLowerCase(),
            )
          )
            return toast.error('Provide a name and a unique email.')
          if (
            confirm('Save user and role changes?') &&
            (await save({
              op: 'user',
              create: !item.id,
              value: { ...item, id: item.id || 'U-' + Date.now() },
            }))
          )
            close()
        }}
      >
        <label className="field">
          Name
          <input
            required
            maxLength={80}
            value={item.name}
            onChange={(e) => set({ ...item, name: e.target.value })}
          />
        </label>
        <label className="field">
          Email
          <input
            type="email"
            required
            value={item.email}
            onChange={(e) => set({ ...item, email: e.target.value })}
          />
        </label>
        <label className="field">
          Role
          <Select
            label="Role"
            items={roles}
            value={item.role}
            set={(role) => set({ ...item, role: role as User['role'] })}
          />
        </label>
        <label>
          <input
            type="checkbox"
            checked={item.enabled}
            onChange={() => set({ ...item, enabled: !item.enabled })}
          />
          Enabled
        </label>
        <button className="btn primary" disabled={busy}>
          Save user
        </button>
      </form>
    </Modal>
  )
}
function CameraForm({ camera, close }: { camera: Camera; close: () => void }) {
  const [item, set] = useState(camera)
  const { save, busy, session } = useWorkspace()
  return (
    <Modal title={camera.id ? 'Edit camera' : 'Register camera'} close={close}>
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault()
          if (!item.name.trim() || !item.site.trim() || !item.area.trim())
            return toast.error('Complete all camera fields.')
          if (
            confirm('Save camera configuration?') &&
            (await save({
              op: 'camera',
              create: !item.id,
              value: { ...item, id: item.id || 'CAM-' + Date.now() },
            }))
          )
            close()
        }}
      >
        {(['name', 'site', 'area'] as const).map((k, i) => (
          <label className="field" key={k}>
            {['Camera name', 'Site', 'Zone assignment'][i]}
            <input
              required
              maxLength={65}
              value={item[k]}
              onChange={(e) => set({ ...item, [k]: e.target.value })}
            />
          </label>
        ))}
        <label className="field">
          Status
          <Select
            label="Camera status"
            items={
              session.demo
                ? ['Online', 'Offline', 'Maintenance']
                : ['Offline', 'Maintenance', ...(item.state === 'Online' ? ['Online'] : [])]
            }
            value={item.state}
            set={(v) => set({ ...item, state: v as Camera['state'] })}
          />
        </label>
        <button className="btn primary" disabled={busy}>
          Save camera
        </button>
      </form>
    </Modal>
  )
}
export default function Admin({ page }: { page: string }) {
  const { data, session, admin, save, busy } = useWorkspace(),
    [params] = useSearchParams()
  const [q, search] = useState(params.get('q') || ''),
    [filter, pick] = useState('All roles'),
    [user, edit] = useState<User>(),
    [camera, select] = useState<Camera>()
  useEffect(() => {
    search(params.get('q') || '')
  }, [params])
  const match = (s: string) => s.toLowerCase().includes(q.toLowerCase())
  const accounts = data.users.filter(
    (u) => match(u.name + u.email) && (filter === 'All roles' || filter === u.role),
  )
  const cameras = data.cameras.filter((c) => match(c.id + c.name + c.site + c.area))
  const audit = data.audit.filter((h) => match(h.actor + h.text))
  async function test(c: Camera) {
    try {
      const online = session.demo
        ? c.state === 'Online'
        : (await request<{ online: boolean }>('cameras/' + encodeURIComponent(c.id) + '/test', 'POST'))
            .online
      toast((session.demo ? 'Simulated · ' : '') + c.name + (online ? ' reachable' : ' unavailable'))
    } catch {
      toast.error('Connection test failed. Retry when the backend is available.')
    }
  }
  if (page === 'system-health') {
    const h = data.health,
      status = (b: boolean | null) => (b === null ? 'Unavailable' : b ? 'Online' : 'Offline')
    const rows = [
      ['Backend', status(h.backend)],
      ['AI engine', status(h.engine)],
      [
        'Connected cameras',
        data.cameras.filter((c) => c.state === 'Online').length + ' / ' + data.cameras.length,
      ],
      ['Storage utilization', h.storage === undefined ? 'Unavailable' : h.storage + '%'],
      ['Pending events', h.pending ?? 'Unavailable'],
      ['Last synchronization', format(data.sync)],
    ]
    return (
      <div className="stack">
        <h1>System Health</h1>
        <div className="gallery">
          {rows.map(([k, v]) => (
            <div className="metric" key={k}>
              <span>{k}</span>
              <h2>{v}</h2>
            </div>
          ))}
        </div>
      </div>
    )
  }
  return (
    <div className="stack">
      <div className="row between">
        <h1>{page === 'users' ? 'Users and Roles' : page === 'cameras' ? 'Cameras' : 'Audit Logs'}</h1>
        {admin && page === 'users' && (
          <button
            className="btn primary"
            onClick={() =>
              edit({ id: '', name: '', email: '', role: 'Security Officer', enabled: true })
            }
          >
            Create user
          </button>
        )}
        {admin && page === 'cameras' && (
          <button
            className="btn primary"
            onClick={() => select({ id: '', name: '', site: '', area: '', state: 'Offline', image: 1 })}
          >
            Register camera
          </button>
        )}
      </div>
      <div className="row">
        <input
          aria-label="Search records"
          placeholder="Search records"
          value={q}
          onChange={(e) => search(e.target.value)}
        />
        {page === 'users' && (
          <Select label="Role" value={filter} set={pick} items={['All roles', ...roles]} />
        )}
      </div>
      {page === 'audit-logs' ? (
        <section className="panel">
          {!audit.length && <Empty />}
          {audit.map((h, n) => (
            <div key={n} className="list-item">
              <span>
                <small>
                  {format(h.time)} · {h.actor}
                </small>
                {h.text}
              </span>
            </div>
          ))}
        </section>
      ) : page === 'users' ? (
        <div className="table-wrap" tabIndex={0} role="region" aria-label="User accounts">
          <table>
            <thead>
              <tr>
                <th>User</th>
                <th>Role</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {accounts.map((u) => (
                <tr key={u.id}>
                  <td>
                    {u.name}
                    <small className="block">{u.email}</small>
                  </td>
                  <td>{u.role}</td>
                  <td>
                    <Badge value={u.enabled ? 'Enabled' : 'Disabled'} />
                  </td>
                  <td>
                    {u.id === session.user.id ? (
                      'Current session'
                    ) : (
                      <button className="btn" onClick={() => edit(u)}>
                        Edit user
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!accounts.length && <Empty />}
        </div>
      ) : (
        <div className="gallery">
          {!cameras.length && <Empty />}
          {cameras.map((c) => (
            <article className="panel stack" key={c.id}>
              <div className="row between">
                <span className="micro">{c.id}</span>
                <Badge value={c.state} />
              </div>
              <div>
                <h2>{c.name}</h2>
                <small>
                  {c.site} · {c.area}
                </small>
              </div>
              {admin && (
                <div className="row">
                  <button className="btn" onClick={() => select(c)}>
                    Edit
                  </button>
                  <button className="btn" onClick={() => test(c)}>
                    Test connection
                  </button>
                  {session.demo && c.state !== 'Maintenance' && (
                    <button
                      disabled={busy}
                      className="link"
                      onClick={() =>
                        save(
                          {
                            op: 'camera',
                            value: { ...c, state: c.state === 'Online' ? 'Offline' : 'Online' },
                          },
                          c.state === 'Online' ? 'Camera offline' : 'Camera online',
                        )
                      }
                    >
                      {c.state === 'Online' ? 'Simulate offline' : 'Reconnect'}
                    </button>
                  )}
                </div>
              )}
            </article>
          ))}
        </div>
      )}
      {user && <Account user={user} close={() => edit(undefined)} />}
      {camera && <CameraForm camera={camera} close={() => select(undefined)} />}
    </div>
  )
}
