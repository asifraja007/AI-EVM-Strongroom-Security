import { useT } from '../../config/language'
import { brand } from '../../config/brand'
import { Link, useLocation } from 'react-router-dom'
import Brand from './Brand'
const pages: Record<string, string[]> = {
  '/unauthorized': ['403', 'Access denied', 'Your role does not include this workspace.'],
  '/session-expired': ['401', 'Session expired', 'Sign in again to continue.'],
  '/service-unavailable': ['503', 'Service unavailable', 'Check your connection, then try again.'],
  '/webgl-unavailable': [
    '3D',
    'WebGL unavailable',
    'The lightweight scene remains available. Check hardware acceleration to enable 3D.',
  ],
}
export default function StatusPage({
  failure = false,
  retry,
}: {
  failure?: boolean
  retry?: () => void
}) {
  const t = useT()

  const { pathname } = useLocation()
  const [code, title, body] = pages[failure ? '/service-unavailable' : pathname] || [
    '404',
    'Page not found',
    'No ' + brand.name + ' workspace matches this address.',
  ]
  return (
    <main id="main" className="center-page">
      <Brand />
      <span className="micro">{code}</span>
      <h1>{t(title)}</h1>
      <p>{t(body)}</p>
      <div className="row">
        {failure && (
          <button className="btn" onClick={retry || (() => location.reload())}>
            {t('Retry')}
          </button>
        )}
        <Link
          className="btn primary"
          to={code === '403' ? '/dashboard' : code === '401' || failure ? '/login' : '/'}
        >
          {t(code === '403' ? 'Overview' : code === '401' || failure ? 'Sign in' : 'Back home')}
        </Link>
      </div>
    </main>
  )
}
