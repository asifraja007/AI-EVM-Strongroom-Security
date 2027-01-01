import { useT } from '../../config/language'
import { useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { useWorkspace } from '../../hooks/workspace'
import { Badge, Empty, Modal, Select } from '../../components/ui/Controls'
import { AuditLog } from '../../components/ui/AuditLog'
import { roles, type Camera, type User } from '../../types/domain'
import { format, usePrefs } from '../../store/preferences'
import { request } from '../../services/api/http'
function Account({ user, close }: { user: User; close: () => void }) {
  const t = useT()

  const { data, save, busy, session } = useWorkspace()
  const [item, set] = useState(user)
  return (
    <Modal title={t(user.id ? 'Edit user' : 'Create user')} close={close}>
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
            return toast.error(t('Provide a name and a unique email.'))
          if (
            confirm(t('Save user and role changes?')) &&
            (await save({
              op: 'user',
              create: !item.id,
              value: {
                ...item,
                site: item.role === 'Administrator' ? undefined : item.site,
                id: item.id || 'U-' + Date.now(),
              },
            }))
          )
            close()
        }}
      >
        <label className="field">
          {t('Name')}
          <input
            required
            maxLength={80}
            value={item.name}
            onChange={(e) => set({ ...item, name: e.target.value })}
          />
        </label>
        <label className="field">
          {t('Email')}
          <input
            type="email"
            required
            value={item.email}
            onChange={(e) => set({ ...item, email: e.target.value })}
          />
        </label>
        <label className="field">
          {t('Role')}
          <Select
            label="Role"
            items={roles}
            value={item.role}
            set={(role) => set({ ...item, role: role as User['role'] })}
          />
        </label>
        {!session.demo && item.role !== 'Administrator' && (
          <label className="field">
            {t('Site access')}
            <select
              value={item.site || ''}
              onChange={(e) => set({ ...item, site: e.target.value || undefined })}
            >
              <option value="">{t('All sites')}</option>
              {Array.from(
                new Set([...data.cameras.map((c) => c.site), ...(user.site ? [user.site] : [])]),
              ).map((site) => (
                <option key={site}>{site}</option>
              ))}
            </select>
          </label>
        )}
        {!session.demo && !user.id && (
          <small>
            {t('Use password recovery to activate credentials. Email delivery must be configured.')}
          </small>
        )}
        <label>
          <input
            type="checkbox"
            checked={item.enabled}
            onChange={() => set({ ...item, enabled: !item.enabled })}
          />
          {t('Enabled')}
        </label>
        <button className="btn primary" disabled={busy}>
          {t('Save user')}
        </button>
      </form>
    </Modal>
  )
}
function CameraForm({ camera, close }: { camera: Camera; close: () => void }) {
  const t = useT()

  const [item, set] = useState(camera)
  const { save, busy, session } = useWorkspace()
  const registry = useQuery({
    queryKey: ['sources'],
    queryFn: () => request<{ id: string; kind: string }[]>('sources'),
    enabled: !session.demo,
  })

  return (
    <Modal title={t(camera.id ? 'Edit camera' : 'Register camera')} close={close}>
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault()
          if (!item.name.trim() || !item.site.trim() || !item.area.trim())
            return toast.error(t('Complete all camera fields.'))
          if (
            confirm(t('Save camera configuration?')) &&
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
            {t(['Camera name', 'Site', 'Zone assignment'][i])}
            <input
              required
              maxLength={65}
              readOnly={!session.demo && !!camera.id && k !== 'name'}
              value={item[k]}
              onChange={(e) => set({ ...item, [k]: e.target.value })}
            />
          </label>
        ))}
        {!session.demo && (
          <>
            <label className="field">
              {t('Physical location')}
              <input
                value={item.location || ''}
                maxLength={120}
                onChange={(e) => set({ ...item, location: e.target.value })}
              />
            </label>
            <label className="field">
              {t('Approved source')}
              <select
                disabled={!!camera.source}
                value={item.source || ''}
                onChange={(e) => set({ ...item, source: e.target.value || undefined, enabled: false })}
              >
                <option value="">{t('Unconnected')}</option>
                {registry.data?.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.id} · {s.kind === 'file' ? t('Controlled test') : s.kind}
                  </option>
                ))}
              </select>
            </label>
            {registry.error ? (
              <p role="alert">{t('Source registry unavailable')}</p>
            ) : (
              registry.data?.length === 0 && (
                <p>{t('Provision a source on the server before enabling capture.')}</p>
              )
            )}
            <label>
              <input
                type="checkbox"
                disabled={!item.source}
                checked={!!item.enabled}
                onChange={(e) => set({ ...item, state: 'Offline', enabled: e.target.checked })}
              />{' '}
              {t('Approve capture, AI monitoring and evidence storage')}
            </label>
          </>
        )}
        {(session.demo || !item.enabled) && (
          <label className="field">
            {t('Status')}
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
        )}
        <button className="btn primary" disabled={busy}>
          {t('Save camera')}
        </button>
      </form>
    </Modal>
  )
}

export default function Admin({ page }: { page: string }) {
  const t = useT()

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
  const site = usePrefs((s) => s.site)
  async function test(c: Camera) {
    try {
      const online = session.demo
        ? c.state === 'Online'
        : (await request<{ online: boolean }>('cameras/' + encodeURIComponent(c.id) + '/test', 'POST'))
            .online
      toast(
        (session.demo ? t('Simulated') + ' · ' : '') +
          c.name +
          ' ' +
          t(online ? 'reachable' : 'unavailable'),
      )
    } catch {
      toast.error(t('Connection test failed. Retry when the backend is available.'))
    }
  }
  if (page === 'system-health') {
    const h = data.health,
      status = (b: boolean | null) => (b === null ? 'Unavailable' : b ? 'Online' : 'Offline')
    const rows = [
      ['Backend', status(h.backend)],
      ['AI engine', status(h.engine)],
      ...(!session.demo
        ? [
            ['Database', status(h.database ?? null)],
            ['CPU', h.cpu === undefined ? 'Unknown' : h.cpu + '%'],
            ['Memory', h.memory === undefined ? 'Unknown' : h.memory + '%'],
            ['Worker heartbeat', h.heartbeat ? format(h.heartbeat) : 'Unknown'],
            ['Last event', h.lastEvent ? format(h.lastEvent) : 'None'],
            ['Last event sync', h.lastSync ? format(h.lastSync) : 'None'],
          ]
        : []),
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
        <h1>{t('System Health')}</h1>
        {h.warning && <p role="alert">{t(h.warning)}</p>}
        {data.cameras.some((c) => c.enabled && c.state !== 'Online') && (
          <p>
            {t(
              'Check camera power, network, server source registry and worker capacity. Disable and re-enable the source after correcting a fault.',
            )}
          </p>
        )}
        <div className="gallery">
          {rows.map(([k, v]) => (
            <div className="metric" key={k}>
              <span>{t(String(k))}</span>
              <h2>{t(String(v))}</h2>
            </div>
          ))}
        </div>
      </div>
    )
  }
  return (
    <div className="stack">
      <div className="row between">
        <h1>
          {t(page === 'users' ? 'Users and Roles' : page === 'cameras' ? 'Cameras' : 'Audit Logs')}
        </h1>
        {admin && page === 'users' && (
          <button
            className="btn primary"
            onClick={() =>
              edit({ id: '', name: '', email: '', role: 'Security Officer', enabled: true })
            }
          >
            {t('Create user')}
          </button>
        )}
        {admin && page === 'cameras' && (
          <button
            className="btn primary"
            onClick={() => select({ id: '', name: '', site: '', area: '', state: 'Offline', image: 1 })}
          >
            {t('Register camera')}
          </button>
        )}
      </div>
      <div className="row">
        <input
          maxLength={200}
          aria-label={t('Search records')}
          placeholder={t('Search records')}
          value={q}
          onChange={(e) => search(e.target.value)}
        />
        {page === 'users' && (
          <Select label="Role" value={filter} set={pick} items={['All roles', ...roles]} />
        )}
      </div>
      {page === 'audit-logs' ? (
        <AuditLog key={JSON.stringify([site, q])} query={q} site={site} />
      ) : page === 'users' ? (
        <div className="table-wrap" tabIndex={0} role="region" aria-label={t('User accounts')}>
          <table>
            <thead>
              <tr>
                <th>{t('User')}</th>
                <th>{t('Role')}</th>
                <th>{t('Status')}</th>
                <th>{t('Actions')}</th>
              </tr>
            </thead>
            <tbody>
              {accounts.map((u) => (
                <tr key={u.id}>
                  <td>
                    {u.name}
                    <small className="block">{u.email}</small>
                  </td>
                  <td>{t(u.role)}</td>
                  <td>
                    <Badge value={u.enabled ? 'Enabled' : 'Disabled'} />
                  </td>
                  <td>
                    {u.id === session.user.id ? (
                      t('Current session')
                    ) : (
                      <button className="btn" onClick={() => edit(u)}>
                        {t('Edit user')}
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
                  {c.site} · {c.area} {c.location} {c.test ? ' · ' + t('Controlled test') : ''}
                </small>
              </div>
              {!session.demo && (
                <div className="stack">
                  <small>
                    {c.resolution || t('No frame')} · {c.fps ?? '—'} sampled fps ·{' '}
                    {c.inferenceMs ?? '—'} ms inference
                    <br />
                    {t('Last changed frame')} · {c.lastFrame ? format(c.lastFrame) : t('Unavailable')}
                    <br />
                    {data.zones.filter((z) => z.enabled && z.camera === c.id).length}{' '}
                    {t('enabled zones')}
                  </small>
                  {c.warning && <p role="alert">{t(c.warning)}</p>}
                </div>
              )}
              {admin && (
                <div className="row">
                  <button className="btn" onClick={() => select(c)}>
                    {t('Edit')}
                  </button>
                  <button className="btn" onClick={() => test(c)}>
                    {t('Test connection')}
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
                      {t(c.state === 'Online' ? 'Simulate offline' : 'Reconnect')}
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
