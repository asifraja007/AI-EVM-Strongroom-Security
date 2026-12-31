import { request, demoAllowed } from '../api/http'
import { roles, type Role, type Session } from '../../types/domain'
const marker = 'sentinel-session'
export function startDemo(role: Role) {
  if (!demoAllowed) throw Error('Demo disabled')
  const index = roles.indexOf(role)
  const name = ['Asha Rao', 'Mira Sen', 'Dev Kumar'][index]
  const session: Session = {
    demo: true,
    user: {
      id: 'U-0' + (index + 1),
      name,
      role,
      email: name.split(' ')[0].toLowerCase() + '@example.test',
      enabled: true,
    },
    expires: Date.now() + 3600000 * 4,
  }
  sessionStorage.setItem(marker, JSON.stringify(session))
  return session
}
export async function current(): Promise<Session> {
  const demo = sessionStorage.getItem(marker)
  if (demo && demoAllowed) return { ...JSON.parse(demo), demo: true }
  return { ...(await request<Omit<Session, 'demo'>>('auth/me')), demo: false }
}
export async function end(demo: boolean) {
  if (!demo) await request('auth/logout', 'POST')
  sessionStorage.removeItem(marker)
  sessionStorage.removeItem('sentinel-data')
}
