import { useT, Language } from '../config/language'
import { flushSync } from 'react-dom'
import { brand } from '../config/brand'
import { useEffect, useState, Suspense } from 'react'
import { useQuery, useQueryClient, useMutation } from '@tanstack/react-query'
import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  Map,
  Monitor,
  Maximize,
  LayoutGrid,
  Video,
  Cctv,
  ScanLine,
  Siren,
  Images,
  ChartNoAxesCombined,
  FileText,
  Users,
  ScrollText,
  Activity,
  Settings,
  LogOut,
  Menu,
  PanelLeft,
  Search,
  Bell,
  Shield,
} from 'lucide-react'
import { toast } from 'sonner'
import { current, end } from '../services/adapters/session'
import { adapter, scope } from '../services/api'
import { ServiceError } from '../services/api/http'
import { useAlerts } from '../services/websocket/useAlerts'
import { format, usePrefs } from '../store/preferences'
import { isOpen, type Action, type Session, type Data } from '../types/domain'
import { Badge, Empty, Loading, Modal, Select } from '../components/ui/Controls'
import Brand from '../components/common/Brand'
import StatusPage from '../components/common/StatusPage'
import type { Workspace } from '../hooks/workspace'
import '../styles/dashboard.css'
const nav = [
  ['', LayoutGrid, 'Overview'],
  ['command', Monitor, 'Command Center'],
  ['live', Video, 'Live Monitoring'],
  ['cameras', Cctv, 'Cameras'],
  ['plan', Map, 'Floor plan'],
  ['zones', ScanLine, 'Perimeter Zones'],
  ['incidents', Siren, 'Incidents'],
  ['evidence', Images, 'Evidence'],
  ['analytics', ChartNoAxesCombined, 'Analytics'],
  ['reports', FileText, 'Reports'],
  ['users', Users, 'Users and Roles'],
  ['audit-logs', ScrollText, 'Audit Logs'],
  ['system-health', Activity, 'System Health'],
  ['settings', Settings, 'Settings'],
] as const
export function Clock() {
  const [time, tick] = useState(Date.now)
  useEffect(() => {
    const t = setInterval(() => tick(Date.now()), 1000)
    return () => clearInterval(t)
  }, [])
  return <time>{format(time)}</time>
}
export default function Shell() {
  const [ending, transition] = useState(false)
  const { data, error, refetch } = useQuery({
    queryKey: ['session'],
    queryFn: current,
    staleTime: 60000,
  })
  if (error)
    return error instanceof ServiceError && error.status === 401 ? (
      <Navigate to="/login" replace />
    ) : (
      <StatusPage failure retry={refetch} />
    )
  if (!data) return <Loading />
  if (!data.user.enabled) return <Navigate to="/login" replace />
  return ending ? <Loading /> : <Console session={data} transition={transition} />
}
function Console({ session, transition }: { session: Session; transition: (value: boolean) => void }) {
  const t = useT()

  const { demo, user } = session,
    admin = user.role === 'Administrator',
    operator = user.role !== 'Auditor'
  const { pathname, search: query } = useLocation(),
    navigate = useNavigate(),
    client = useQueryClient()
  const pref = usePrefs(),
    [dialog, open] = useState(''),
    [q, search] = useState(''),
    [mobile, menu] = useState(false)
  const api = adapter(demo),
    key = ['workspace', demo, user.id]
  const {
    data: all,
    error,
    refetch,
  } = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => api.read(client.getQueryData<Data>(key), signal),
    refetchInterval: demo ? false : 10000,
  })
  const mutation = useMutation({ mutationFn: api.write, networkMode: 'always', scope: { id: 'write' } })
  const [online, network] = useState(navigator.onLine)
  useEffect(() => {
    const update = () => network(navigator.onLine)
    window.addEventListener('online', update)
    window.addEventListener('offline', update)
    return () => {
      window.removeEventListener('online', update)
      window.removeEventListener('offline', update)
    }
  }, [])
  const { connection, critical, dismiss } = useAlerts(session, refetch)
  const items = nav.filter(
    ([id]) =>
      !(
        (id === 'users' && !admin) ||
        (['live', 'plan', 'command'].includes(id) && !operator) ||
        (id === 'audit-logs' && user.role === 'Security Officer')
      ),
  )
  const page = items.find(([id]) => id === (pathname.split('/')[2] || ''))
  function palette() {
    search('')
    open('Search workspace')
  }
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        palette()
      }
      if (e.key === 'Escape') menu(false)
    }
    window.addEventListener('keydown', key)
    let expire: number
    function check() {
      const remaining = session.expires - Date.now()
      if (remaining > 0) {
        expire = window.setTimeout(check, Math.min(remaining, 2147483647))
        return
      }
      client.clear()
      sessionStorage.removeItem('sentinel-session')
      sessionStorage.removeItem('sentinel-data')
      navigate('/session-expired', { replace: true })
    }
    check()
    return () => {
      window.removeEventListener('keydown', key)
      clearTimeout(expire)
    }
  }, [session, client, navigate])
  useEffect(() => {
    menu(false)
    open('')
  }, [pathname, query])
  async function logout() {
    try {
      flushSync(() => transition(true))
      await client.cancelQueries()
      await end(demo)
      client.clear()
      pref.set({ site: 'All sites', seen: 0, alias: '' })
      navigate('/login', { replace: true })
    } catch {
      transition(false)
      toast.error(t('Sign out failed. Check the service and retry.'))
    }
  }
  async function save(action: Action, message = 'Changes saved') {
    try {
      const result = await mutation.mutateAsync(action)
      await client.cancelQueries({ queryKey: key })
      client.setQueryData(key, result)
      if (message) toast.success(t(message))
      return true
    } catch (e) {
      if (e instanceof ServiceError && e.status === 401) navigate('/session-expired')
      else toast.error(t((e as Error).message))
      return false
    }
  }
  if (!page) return <Navigate to="/unauthorized" replace />
  if (error instanceof ServiceError && [401, 403].includes(error.status))
    return <Navigate to={error.status === 401 ? '/session-expired' : '/unauthorized'} replace />
  if (!all) return error ? <StatusPage failure retry={refetch} /> : <Loading />
  const sites = ['All sites', ...new Set(all.cameras.map((c) => c.site))]
  const site = sites.includes(pref.site) ? pref.site : 'All sites'
  const initials = (pref.alias || user.name).slice(0, 2).toUpperCase()
  const shortcut = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘ K' : 'Ctrl K'
  const data: Data = scope(all, site),
    unread = data.incidents.filter((i) => i.time > pref.seen).length
  const activeCritical =
    critical &&
    data.incidents.find(
      (incident) => incident.id === critical && incident.severity === 'Critical' && isOpen(incident),
    )
  const ctx: Workspace = { data, session, admin, operator, save, busy: mutation.isPending, logout }
  const results = [
    ...items.map(([id, , label]) => [t(label), id]),
    ...data.incidents.map((i) => [i.id + ' · ' + i.zone, 'incidents?id=' + encodeURIComponent(i.id)]),
    ...data.cameras.map((c) => [c.name + ' · ' + c.id, 'cameras?q=' + encodeURIComponent(c.id)]),
  ]
    .filter(([v]) => v.toLowerCase().includes(q.toLowerCase()))
    .slice(0, 20)
  return (
    <div
      className={
        'console ' +
        (pref.collapsed ? 'compact-nav ' : '') +
        (mobile ? 'show-menu ' : '') +
        (pref.compact ? 'dense ' : '') +
        (pref.motion ? 'no-motion' : '')
      }
    >
      {mobile && (
        <button aria-label={t('Close navigation')} className="scrim" onClick={() => menu(false)} />
      )}
      <aside className="sidebar">
        <Brand />
        <nav aria-label={t('Workspace')}>
          {items.map(([id, Icon, name]) => (
            <NavLink
              key={name}
              to={'/dashboard' + (id ? '/' + id : '')}
              end
              title={t(name)}
              aria-label={t(name)}
              onClick={() => menu(false)}
            >
              <Icon size={18} />
              <span>{t(name)}</span>
            </NavLink>
          ))}
        </nav>
        <button className="logout" onClick={() => open('Log out')} aria-label={t('Logout')}>
          <LogOut size={18} />
          <span>{t('Logout')}</span>
        </button>
      </aside>
      <div className="desk">
        <header className="topbar">
          <button
            className="toggle-sidebar"
            aria-label={t(pref.collapsed ? 'Expand sidebar' : 'Collapse sidebar')}
            aria-expanded={!pref.collapsed}
            onClick={() => pref.set({ collapsed: !pref.collapsed })}
          >
            <PanelLeft size={19} />
          </button>
          <button className="hamburger" aria-label={t('Open navigation')} onClick={() => menu(true)}>
            <Menu />
          </button>
          <div className="crumb">
            <Link to="/dashboard">{brand.name}</Link> / <strong>{t(page[2])}</strong>
          </div>
          <button
            className="search-key"
            aria-label={t('Search') + ' ' + shortcut + ' · ' + t('Search workspace')}
            aria-keyshortcuts="Control+k Meta+k"
            onClick={palette}
          >
            <Search size={17} />
            <span>
              {t('Search')} <kbd>{shortcut}</kbd>
            </span>
          </button>
          <Select items={sites} value={site} label="Site" set={(site) => pref.set({ site })} />
          <button
            className="bell"
            onClick={() => open('Notifications')}
            aria-label={t('Notifications') + ', ' + unread + ' ' + t('Unread').toLowerCase()}
          >
            <Bell size={20} />
            {unread > 0 && <b>{Math.min(99, unread)}</b>}
          </button>
          <Link
            className="avatar"
            to="settings"
            title={user.role}
            aria-label={t('User profile') + ' · ' + initials}
          >
            {initials}
          </Link>
        </header>
        <main id="main" className="workspace">
          <div className="row between statusline">
            <div className="row">
              <span className="micro">{t(demo ? 'Demo · Simulated data' : 'Live workspace')}</span>
              <Badge value={connection} />
            </div>
            <div className="row">
              <Language />
              <Clock />
              {document.fullscreenEnabled && (
                <button
                  className="icon"
                  aria-label={t('Toggle fullscreen')}
                  onClick={() => {
                    void (
                      document.fullscreenElement
                        ? document.exitFullscreen()
                        : document.documentElement.requestFullscreen()
                    ).catch(() => toast.error(t('Fullscreen unavailable')))
                  }}
                >
                  <Maximize size={17} />
                </button>
              )}
            </div>
          </div>
          {!demo && !online && (
            <div role="alert">
              {t('Network unavailable · Last synchronized')} {format(data.sync)}
            </div>
          )}
          {!demo && data.health.warning && <div role="alert">{data.health.warning}</div>}
          {!demo && !!data.health.pending && (
            <Link className="link" to="system-health">
              {data.health.pending} events pending synchronization
            </Link>
          )}
          {!demo &&
            !activeCritical &&
            data.incidents.some((i) => i.severity === 'Critical' && isOpen(i)) && (
              <Link className="critical-banner row" to="incidents">
                {t('Open critical incidents')} ·{' '}
                {data.incidents.filter((i) => i.severity === 'Critical' && isOpen(i)).length} ·{' '}
                {t('Review')}
              </Link>
            )}
          {error && (
            <div role="alert">
              {t('Showing last synchronized data.')}{' '}
              <button onClick={() => refetch()} className="link">
                {t('Retry')}
              </button>
            </div>
          )}
          {activeCritical && (
            <div className="critical-banner row between">
              <Link to={'incidents?id=' + critical}>
                {t('Critical incident')} {critical} · {t('Review')}
              </Link>
              <button onClick={dismiss}>{t('Dismiss')}</button>
            </div>
          )}
          <Suspense fallback={<Loading />}>
            <Outlet context={ctx} />
          </Suspense>
        </main>
      </div>
      {dialog && (
        <Modal title={t(dialog)} close={() => open('')} drawer={dialog === 'Notifications'}>
          {dialog === 'Log out' ? (
            <div className="stack">
              <p>
                {t('End this session?')} {demo && t('Demo changes will be cleared.')}
              </p>
              <button className="btn destructive" onClick={logout}>
                {t('Confirm logout')}
              </button>
            </div>
          ) : dialog === 'Notifications' ? (
            <div className="stack">
              <button className="btn" onClick={() => pref.set({ seen: Date.now() })}>
                {t('Mark all as read')}
              </button>
              {!data.incidents.length && <Empty />}
              {data.incidents.map((i) => (
                <Link
                  key={i.id}
                  className="list-item"
                  onClick={() => open('')}
                  to={'incidents?id=' + i.id}
                >
                  <Badge value={i.severity} />
                  <span>
                    {i.id} · {i.zone} {i.time > pref.seen ? ' · ' + t('Unread') : ''}
                    <small className="block">{format(i.time)}</small>
                  </span>
                </Link>
              ))}
            </div>
          ) : (
            <div className="stack">
              <input
                aria-label={t('Search')}
                placeholder={t('Pages, cameras or incidents')}
                value={q}
                onChange={(e) => search(e.target.value)}
              />
              {!results.length && <Empty />}
              {results.map(([name, path]) => (
                <Link key={path} className="row" onClick={() => open('')} to={'/dashboard/' + path}>
                  <Shield size={16} />
                  {name}
                </Link>
              ))}
            </div>
          )}
        </Modal>
      )}
    </div>
  )
}
